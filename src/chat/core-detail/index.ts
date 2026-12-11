import {
  CHAT_FRAME_TYPE, OPC_WORKER_FRAME_PREFIX, SUBAGENT_FRAME_PREFIX, TASK_FILE_SOURCE,
  createRound, decodeFrame, reduceRound,
  type CoreContentBlock, type DecodeFrameOptions, type FrameIssue,
  type RoundEvent, type RoundKind, type RoundState, type WireFrame,
} from '../core-sse/index.js';
import { asRecord, readId, readString } from '../core-sse/protocol.js';
import { parseDetailFrames, scanDetailFrames, type DetailFrameIssue } from './parse.js';

export { parseDetailFrames } from './parse.js';
export type { DetailFrame, DetailFrameIssue, DetailParseResult } from './parse.js';

export type TaskHistoryFileStatus = 'WAITING' | 'FINISH' | 'FAIL';

export interface TaskHistoryFile {
  readonly fileName: string;
  readonly fileId?: string;
  readonly fileSource?: string | null;
  readonly filePath?: string;
  readonly createTime?: string;
  readonly fileStatus?: TaskHistoryFileStatus;
}

export interface TaskHistoryFeedback {
  readonly feedbackType: string | null;
  readonly chatId?: string;
  readonly reasons?: readonly string[] | null;
  readonly content?: string | null;
}

export interface TaskHistoryAnswer {
  readonly chatId: string;
  readonly chunkId: string;
  readonly chunkType: string;
  readonly optionId?: string | null;
  readonly userMessage?: string | null;
}

export interface TaskHistoryRecord<TFile extends TaskHistoryFile = TaskHistoryFile> {
  readonly chatId: string;
  readonly question: string;
  readonly createTime?: string | null;
  readonly skillName?: string | null;
  readonly skillCode?: string | null;
  readonly answer?: string | null;
  readonly files?: readonly TFile[] | null;
  readonly feedback?: TaskHistoryFeedback | null;
  readonly chatAnswerList?: readonly TaskHistoryAnswer[] | null;
}

export interface ReplayTaskRecordsOptions<T extends CoreContentBlock = never> {
  readonly kind?: RoundKind;
  readonly mapCustomFrame?: DecodeFrameOptions<T>['mapCustomFrame'];
}

export interface ReplayedTaskRound<T extends CoreContentBlock = never, TFile extends TaskHistoryFile = TaskHistoryFile> {
  readonly chatId: string;
  readonly question: string;
  readonly createTime?: string;
  readonly skillName?: string;
  readonly feedback?: TaskHistoryFeedback | null;
  readonly files: readonly TFile[];
  readonly uploadFiles: readonly TFile[];
  readonly outputFiles: readonly TFile[];
  readonly outputPkgFiles: readonly TFile[];
  readonly outputSkillPkgFiles: readonly TFile[];
  readonly state: RoundState<T>;
}

export interface TaskHistoryIssue extends Omit<DetailFrameIssue, 'code'> {
  readonly code: DetailFrameIssue['code'] | FrameIssue['code'];
  readonly recordIndex: number;
  readonly chatId: string;
}

export interface ReplayedTaskRecords<T extends CoreContentBlock = never, TFile extends TaskHistoryFile = TaskHistoryFile> {
  readonly kind: RoundKind;
  readonly rounds: readonly ReplayedTaskRound<T, TFile>[];
  readonly issues: readonly TaskHistoryIssue[];
}

const REPLAY_BATCH_SIZE = 512;
const MAX_OPC_PROBE_FRAMES = 8;
const OPC_STATUS_MESSAGE_RE = /专家团|\bopc\b/i;

const OPC_SIGNAL_FRAME_TYPES = new Set<string>([
  CHAT_FRAME_TYPE.OPC_AGENT_REPLY_START,
  CHAT_FRAME_TYPE.OPC_AGENT_REPLY_END,
  CHAT_FRAME_TYPE.OPC_TEAM_SUMMARY,
]);

const ORDINARY_EARLY_EXIT_TYPES = new Set<string>([
  CHAT_FRAME_TYPE.THINK_MSG,
  CHAT_FRAME_TYPE.THINK_MSG_START,
  CHAT_FRAME_TYPE.THINK_MSG_END,
  CHAT_FRAME_TYPE.ASSISTANT_MSG,
  CHAT_FRAME_TYPE.ASSISTANT_MSG_START,
  CHAT_FRAME_TYPE.ASSISTANT_MSG_END,
  CHAT_FRAME_TYPE.TOOL_CALL,
  CHAT_FRAME_TYPE.TOOL_CALL_START,
  CHAT_FRAME_TYPE.TOOL_CALL_END,
  CHAT_FRAME_TYPE.TOOL_RESPONSE,
  CHAT_FRAME_TYPE.ASK_USER_QUESTION,
  CHAT_FRAME_TYPE.CONTEXT_COMPRESSING,
  CHAT_FRAME_TYPE.CONTEXT_COMPRESSED,
  CHAT_FRAME_TYPE.CONTEXT_COMPRESSED_FAILED,
  CHAT_FRAME_TYPE.CONTEXT_COMPRESSION_FAILED,
]);

type RecordAnswerMode = 'opc' | 'ordinary' | 'unknown';

function detectRecordAnswerMode(answer: unknown): RecordAnswerMode {
  if (typeof answer !== 'string' || !answer.trim()) return 'unknown';

  let mode: RecordAnswerMode = 'unknown';
  let scannedFrames = 0;

  scanDetailFrames(answer, (rawJson) => {
    scannedFrames += 1;
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawJson);
    } catch {
      return scannedFrames >= MAX_OPC_PROBE_FRAMES;
    }

    const data = asRecord(parsedJson);
    const type = data && Object.prototype.hasOwnProperty.call(data, 'type') ? readId(data.type) : undefined;
    if (!data || !type) {
      return scannedFrames >= MAX_OPC_PROBE_FRAMES;
    }

    const opc = asRecord(data.opc);
    const hasOpcMeta = Boolean(readId(opc?.run_id) || readId(opc?.agent_id));
    const isOpcFrameType = OPC_SIGNAL_FRAME_TYPES.has(type) || type.startsWith(OPC_WORKER_FRAME_PREFIX);
    const isOpcStartStatus =
      type === CHAT_FRAME_TYPE.STATUS && OPC_STATUS_MESSAGE_RE.test(readString(data.message) ?? '');

    if (isOpcFrameType || hasOpcMeta || isOpcStartStatus) {
      mode = 'opc';
      return true;
    }

    if (ORDINARY_EARLY_EXIT_TYPES.has(type) || type.startsWith(SUBAGENT_FRAME_PREFIX)) {
      mode = 'ordinary';
      return true;
    }

    return scannedFrames >= MAX_OPC_PROBE_FRAMES;
  });

  return mode;
}

function hasOpcTaskRecords(records: readonly TaskHistoryRecord[]): boolean {
  for (const record of records) {
    const mode = detectRecordAnswerMode(record?.answer);
    if (mode === 'opc') return true;
    if (mode === 'ordinary') return false;
  }
  return false;
}

function appendUserAnswers<T extends CoreContentBlock>(
  record: TaskHistoryRecord,
  events: RoundEvent<T>[],
): void {
  const seen = new Set<string>();
  for (const answer of record.chatAnswerList ?? []) {
    if (answer?.chatId !== record.chatId || answer.chunkType !== CHAT_FRAME_TYPE.ASK_USER_QUESTION) continue;
    const sourceId = readId(answer.chunkId);
    if (!sourceId || seen.has(sourceId)) continue;
    seen.add(sourceId);

    const optionId = readId(answer.optionId);
    const userMessage = readString(answer.userMessage)?.trim() || undefined;
    if (optionId || userMessage) events.push({ kind: 'user.answer', sourceId, optionId, userMessage });
  }
}

export function replayTaskRecords<T extends CoreContentBlock = never, TFile extends TaskHistoryFile = TaskHistoryFile>(
  records: readonly TaskHistoryRecord<TFile>[],
  options: ReplayTaskRecordsOptions<T> = {},
): ReplayedTaskRecords<T, TFile> {
  const kind = options.kind ?? (hasOpcTaskRecords(records) ? 'opc' : 'ordinary');
  const issues: TaskHistoryIssue[] = [];
  const decodeOptions: DecodeFrameOptions<T> = { source: 'history', mapCustomFrame: options.mapCustomFrame };

  const rounds = records.map((record, recordIndex): ReplayedTaskRound<T, TFile> => {
    const { chatId, question, createTime, skillName, skillCode, feedback } = record;
    let state = createRound<T>({ roundKey: chatId, kind });
    const events: RoundEvent<T>[] = [];

    scanDetailFrames(
      record.answer,
      (rawJson, frameIndex, offset) => {
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawJson);
        } catch {
          issues.push({ code: 'invalid_json', frameIndex, offset, recordIndex, chatId });
          return;
        }
        const data = asRecord(parsedJson);
        if (!data || !Object.prototype.hasOwnProperty.call(data, 'type') || !readId(data.type)) {
          issues.push({ code: 'invalid_frame', frameIndex, offset, recordIndex, chatId });
          return;
        }
        const decoded = decodeFrame(data as WireFrame, decodeOptions);
        if (decoded.ok) {
          events.push(decoded.event);
          if (events.length >= REPLAY_BATCH_SIZE) {
            state = reduceRound(state, events).state;
            events.length = 0;
          }
        } else {
          issues.push({ code: decoded.issue.code, frameIndex, offset, recordIndex, chatId });
        }
      },
      (issue) => issues.push({ ...issue, recordIndex, chatId }),
    );
    appendUserAnswers(record, events);
    events.push({ kind: 'input.end', reason: 'closed' });
    state = reduceRound(state, events).state;

    const files = record.files ?? [];
    return {
      chatId,
      question,
      createTime: createTime ?? undefined,
      skillName: skillName || skillCode || undefined,
      feedback,
      files,
      uploadFiles: files.filter(
        (file) => file?.fileSource === TASK_FILE_SOURCE.UPLOAD || file?.fileSource === TASK_FILE_SOURCE.OUT_BROWSER,
      ),
      outputFiles: files.filter((file) => file?.fileSource === TASK_FILE_SOURCE.OUT),
      outputPkgFiles: files.filter((file) => file?.fileSource === TASK_FILE_SOURCE.OUT_PKG),
      outputSkillPkgFiles: files.filter((file) => file?.fileSource === TASK_FILE_SOURCE.OUT_SKILL_PKG),
      state,
    };
  });
  issues.sort((left, right) => left.recordIndex - right.recordIndex || left.frameIndex - right.frameIndex);
  return { kind, rounds, issues };
}

export function testCoreDetail(): string {
  return 'core-detail:ok';
}
