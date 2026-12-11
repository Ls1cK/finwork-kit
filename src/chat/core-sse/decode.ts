import {
  CHAT_BLOCK_TYPE, CHAT_FRAME_TYPE, OPC_WORKER_FRAME_PREFIX, SUBAGENT_FRAME_PREFIX,
} from './constants.js';
import { asRecord, readId, readString } from './protocol.js';
import type { CoreContentBlock, DecodeFrameOptions, DecodeFrameResult, TextPatch, WireFrame } from './types.js';

type LifecyclePhase = 'START' | 'END';

const CONTENT_LIFECYCLE_MAP: Readonly<Record<string, { type: string; phase?: LifecyclePhase }>> = {
  [CHAT_FRAME_TYPE.ASSISTANT_MSG]: { type: CHAT_BLOCK_TYPE.ASSISTANT_MSG },
  [CHAT_FRAME_TYPE.ASSISTANT_MSG_START]: { type: CHAT_BLOCK_TYPE.ASSISTANT_MSG, phase: 'START' },
  [CHAT_FRAME_TYPE.ASSISTANT_MSG_END]: { type: CHAT_BLOCK_TYPE.ASSISTANT_MSG, phase: 'END' },
  [CHAT_FRAME_TYPE.THINK_MSG]: { type: CHAT_BLOCK_TYPE.THINK_MSG },
  [CHAT_FRAME_TYPE.THINK_MSG_START]: { type: CHAT_BLOCK_TYPE.THINK_MSG, phase: 'START' },
  [CHAT_FRAME_TYPE.THINK_MSG_END]: { type: CHAT_BLOCK_TYPE.THINK_MSG, phase: 'END' },
  [CHAT_FRAME_TYPE.TOOL_CALL]: { type: CHAT_BLOCK_TYPE.TOOL_CALL },
  [CHAT_FRAME_TYPE.TOOL_CALL_START]: { type: CHAT_BLOCK_TYPE.TOOL_CALL, phase: 'START' },
  [CHAT_FRAME_TYPE.TOOL_CALL_END]: { type: CHAT_BLOCK_TYPE.TOOL_CALL, phase: 'END' },
};

const TEXT_LIFECYCLE_TYPES = new Set<string>([
  CHAT_FRAME_TYPE.ASSISTANT_MSG,
  CHAT_FRAME_TYPE.ASSISTANT_MSG_START,
  CHAT_FRAME_TYPE.ASSISTANT_MSG_END,
  CHAT_FRAME_TYPE.THINK_MSG,
  CHAT_FRAME_TYPE.THINK_MSG_START,
  CHAT_FRAME_TYPE.THINK_MSG_END,
]);

// WORKER_ 仅承载 worker 回复内部的内容生命周期帧与 TOOL_RESPONSE，不含会话级控制帧。
const WORKER_ALLOWED_UNSCOPED_TYPES = new Set<string>([
  ...Object.keys(CONTENT_LIFECYCLE_MAP),
  CHAT_FRAME_TYPE.TOOL_RESPONSE,
]);

// SUBAGENT_ 仅承载子智能体生命周期、USAGE_INFO 及内部内容/工具帧。
const SUBAGENT_ALLOWED_UNSCOPED_TYPES = new Set<string>([
  ...WORKER_ALLOWED_UNSCOPED_TYPES,
  CHAT_FRAME_TYPE.USAGE_INFO,
]);

// 顶级已知帧包含已消费的对话/OPC/SubAgent 帧，以及暂只做白名单保留的控制/扩展帧。
const TOP_LEVEL_KNOWN_TYPES = new Set<string>(Object.values(CHAT_FRAME_TYPE));

function stripScopePrefix(type: string): { scope: 'worker' | 'subagent' | 'top'; unscoped: string } {
  if (type.startsWith(OPC_WORKER_FRAME_PREFIX)) {
    return { scope: 'worker', unscoped: type.slice(OPC_WORKER_FRAME_PREFIX.length) };
  }
  if (type.startsWith(SUBAGENT_FRAME_PREFIX)) {
    return { scope: 'subagent', unscoped: type.slice(SUBAGENT_FRAME_PREFIX.length) };
  }
  return { scope: 'top', unscoped: type };
}

function isKnownFrame(type: string): boolean {
  if (TOP_LEVEL_KNOWN_TYPES.has(type)) return true;
  const { scope, unscoped } = stripScopePrefix(type);
  if (scope === 'worker') return WORKER_ALLOWED_UNSCOPED_TYPES.has(unscoped);
  if (scope === 'subagent') return SUBAGENT_ALLOWED_UNSCOPED_TYPES.has(unscoped);
  return false;
}

export function isContentLifecycleOrResponseFrame(type: string): boolean {
  return Object.prototype.hasOwnProperty.call(CONTENT_LIFECYCLE_MAP, type) ||
    type === CHAT_FRAME_TYPE.TOOL_RESPONSE;
}

export function getLifecycle(type: string): { type: string; phase?: LifecyclePhase } {
  return Object.prototype.hasOwnProperty.call(CONTENT_LIFECYCLE_MAP, type)
    ? CONTENT_LIFECYCLE_MAP[type]
    : { type };
}

export function getTextPatch(frame: WireFrame): TextPatch | undefined {
  const { unscoped } = stripScopePrefix(frame.type);
  if (!TEXT_LIFECYCLE_TYPES.has(unscoped)) return undefined;
  const content = readString(frame.content);
  if (content !== undefined) return { mode: 'replace', text: content };
  const delta = readString(frame.text_delta);
  if (delta !== undefined) return { mode: 'append', text: delta };
}

export function decodeFrame<T extends CoreContentBlock = never>(
  input: unknown,
  options: DecodeFrameOptions<T> = {},
): DecodeFrameResult<T> {
  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      return { ok: false, issue: { code: 'invalid_json' } };
    }
  }

  const record = asRecord(value);
  const type = record && Object.prototype.hasOwnProperty.call(record, 'type') && readId(record.type);
  if (!type) return { ok: false, issue: { code: 'invalid_frame' } };
  const frame = record as WireFrame;

  if (isKnownFrame(type)) {
    return { ok: true, event: { kind: 'frame', frame, source: options.source ?? 'stream', text: getTextPatch(frame) } };
  }

  const event = options.mapCustomFrame?.(frame);
  if (event === undefined) return { ok: false, issue: { code: 'unknown_frame', frameType: type } };
  const eventRecord = asRecord(event);
  const block = asRecord(eventRecord?.block);
  if (eventRecord?.kind !== 'content' || !block || !readId(block.id) || !readId(block.type) ||
    (block.content !== undefined && typeof block.content !== 'string') ||
    (eventRecord.replyId !== undefined && !readId(eventRecord.replyId))) {
    return { ok: false, issue: { code: 'invalid_frame', frameType: type } };
  }
  return { ok: true, event };
}
