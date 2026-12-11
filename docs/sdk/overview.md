---
title: SDK 概览
description: 全面介绍 chat/core-sse 与 chat/core-detail 全部 10 个核心业务函数、状态结构与标准协议帧。
---

# SDK 概览

SDK 由 `@lz19.02/finwork-kit/chat/core-sse` 与 `@lz19.02/finwork-kit/chat/core-detail` 两个纯逻辑子路径组成，不依赖 React、DOM 或 CSS，可在浏览器应用或 Node ESM 中直接运行。实时 SSE 流与历史详情回放输出**同构的 `RoundState`**，可直接喂给同一套 UI 组件（见[对接组件](/sdk/components)）。

## 公开函数总览

| 函数 | 导入入口 | 适用时机 | 核心输入 / 输出 |
| --- | --- | --- | --- |
| `createRound` | `chat/core-sse` | 发起一轮新对话时 | `({ roundKey, kind })` → 初始 `RoundState` |
| `decodeFrame` | `chat/core-sse` | 解码单条 SSE JSON / 对象时 | `(input, options?)` → `DecodeFrameResult` |
| `reduceRound` | `chat/core-sse` | 单轮批量送入事件 / 用户回答 / 收尾事件时 | `(previous, events)` → `{ state, intents }` |
| `reduceStreamBatch` | `chat/core-sse` | 多任务并发 SSE 攒批刷新时 | `(targets, frames, options?)` → `{ updates, intents, issues }` |
| `groupOpcTimeline` | `chat/core-sse` | 将 `OpcRoundState` 聚合为前端时间线条目时 | `(state)` → `OpcGroupedTimelineEntry[]` |
| `isOpcBlockStreaming` | `chat/core-sse` | 判断 OPC 块（文本/工具）是否仍在流式输出时 | `(block)` → `boolean` |
| `resolveOpcExecution` | `chat/core-sse` | 点击 OPC 派发项或回传项查看详情时 | `(state, target)` → `{ assignment?, reply? } \| undefined` |
| `getCommandToolName` | `chat/core-sse` | 识别并规范化内置命令工具名称时 | `(name)` → `'BASH' \| 'EXECUTE_SHELL_COMMAND' \| 'EXECUTE_PYTHON_CODE' \| undefined` |
| `parseDetailFrames` | `chat/core-detail` | 单独解析或校验 `<data>...</data>` 历史串时 | `(answer)` → `{ frames, issues }` |
| `replayTaskRecords` | `chat/core-detail` | 批量回放任务历史记录并提取分类文件与回显问答时 | `(records, options?)` → `{ kind, rounds, issues }` |

---

## 核心函数详解

### 1. `createRound`

创建一轮普通或 OPC 协作对话的初始不可变快照。

- **签名**：`createRound<T = never>({ roundKey: string, kind: 'ordinary' | 'opc' }): RoundState<T>`
- **建议**：使用宿主本轮的稳定回答 ID 或 `chatId` 作为 `roundKey`（工具、内容等派生 block ID 均以它为命名空间）。

### 2. `decodeFrame`

将原始 SSE 文本（如 `event.data` 的 JSON 字符串）或已解析对象解码为标准化 `RoundEvent`。

- **签名**：`decodeFrame<T = never>(input: unknown, options?: DecodeFrameOptions<T>): DecodeFrameResult<T>`
- **选项 `DecodeFrameOptions`**：
  - `source?: 'stream' | 'history'`（默认 `'stream'`）：区分实时流合并策略（如保护空白快照不被误覆盖、产生浏览器开关 `intent`）与历史回放策略。
  - `mapCustomFrame?: (frame: WireFrame) => CustomContentEvent<T> | undefined`：映射业务自定义扩展帧。
- **返回值**：
  - 成功：`{ ok: true, event }`（标准帧 `FrameEvent` 或自定义块 `CustomContentEvent`）。
  - 失败：`{ ok: false, issue: { code: 'invalid_json' | 'invalid_frame' | 'unknown_frame', frameType? } }`。
- **校验规则**：缺少合法 `type` 会返回 `invalid_frame`；`TASK_COMPLETED` 若缺失或包含非标准 `status` 不再报 `invalid_frame`，而是正常解码并在归并时归一化为 `'uncompleted'`（保留 `message` 与 `durationSeconds`，后续 `TASK_COMPLETED` 按到达顺序覆写前置终态）。`WORKER_` 前缀仅允许 worker 回复内内容/工具帧，`SUBAGENT_` 前缀仅允许子智能体支持帧；越界前缀帧会返回 `unknown_frame` 或交由 `mapCustomFrame` 拦截。

### 3. `reduceRound`

按事件顺序推进单轮状态并产出浏览器副作用意图，始终返回新对象而不修改 `previous`。

- **签名**：`reduceRound<T = never>(previous: RoundState<T>, events: readonly RoundEvent<T>[]): RoundUpdate<RoundState<T>>`
- **支持的 `RoundEvent`**：
  - `FrameEvent` / `CustomContentEvent`：来自 `decodeFrame`。
  - `UserAnswerEvent`：`{ kind: 'user.answer', sourceId, optionId?, userMessage? }`，将用户提交的追问答案写入对应问题块并清除 `pendingQuestion`。
  - `InputEndEvent`：`{ kind: 'input.end', reason: 'closed' | 'cancelled' | 'failed', error? }`，在连接正常关闭、手动取消或异常中断时调用。
- **返回值**：`{ state, intents }`，其中 `intents` 包含实时流中产生的 `{ type: 'browser.open', url }` 与 `{ type: 'browser.close' }`。
- **边界规则**：
  - 显式 `TASK_COMPLETED` 终态优先级高于 `input.end`；若已收到终态，后续正常 `closed` 不会覆盖状态，但若从未收到终态而连接关闭，则标记为 `'uncompleted'`。
  - 一旦输入关闭，该轮进入终结态，后续重复送入的帧会被忽略。
  - 重复送入同一条 `text_delta` 会重复追加，断线重连防重需由宿主结合服务端游标控制。

### 4. `reduceStreamBatch`

多任务并发场景下的批处理入口（适合按 animation frame 或定时器攒批刷新 store），同时完成解码、归并、错位/已关闭帧过滤以及全局 `intents` 保序。

- **签名**：
  ```ts
  reduceStreamBatch<T = never>(
    targets: readonly StreamBatchTarget<T>[],
    frames: readonly StreamBatchFrame[],
    options?: Pick<DecodeFrameOptions<T>, 'mapCustomFrame'>,
  ): StreamBatchResult<T>
  ```
- **入参结构**：
  - `targets`：`{ taskId, answerId, state, end? }[]`，每个 `taskId` 仅应传当前正在接收的一份 `state`；可选 `end` 仅作用于本批。
  - `frames`：`{ taskId, answerId, data }[]`，`data` 可为 JSON 字符串或对象。
- **返回值**：
  - `updates`：仅包含本批实际发生变更的 `{ taskId, answerId, state }`，未变化的不返回以减少 UI 无效重渲染。
  - `intents`：所有命中轮次的 `{ type, url?, taskId, answerId, order }`，严格按原始帧 `order` 排序。
  - `issues`：本批解码失败诊断 `{ code, frameType?, taskId, answerId, order }`。
- **防竞态准则**：当 `end.reason === 'closed'` 时先消费本批该任务的尾帧再收尾；当 `reason` 为 `'cancelled'` 或 `'failed'` 时直接收尾并丢弃本批同轮未消费帧。打开 SSE 连接时应锁定 `taskId` 与 `answerId`，提交 `updates` 和执行 `intents` 前再次比对是否仍为当前轮次。

### 5. `groupOpcTimeline`

将 `OpcRoundState.timeline` 中的细粒度事件聚合为面向 UI 渲染的连续阶段（团长连续块自动合组、同回复派发自动合并成一张任务派发卡、团员汇报独立成卡，且跳过纯空白团长块）。

- **签名**：`groupOpcTimeline<T = never>(state: OpcRoundState<T>): OpcGroupedTimelineEntry<T>[]`
- **返回项 `kind`**：
  - `'leader'`：`{ id, kind: 'leader', reply, content: OpcBlock[] }`
  - `'dispatch'`：`{ id, kind: 'dispatch', reply?, assignmentIds: string[] }`
  - `'report'`：`{ id, kind: 'report', reply }`

### 6. `isOpcBlockStreaming`

判断单个 `OpcBlock`（来自 `groupOpcTimeline` 或 `reply.blocks`）是否处于流式执行中：
- `TOOL_CALL` 块：`!block.state && !block.responseReceived` 时返回 `true`。
- 文本块（`THINK_MSG` / `ASSISTANT_MSG`）：读取 `block.streaming`。

### 7. `resolveOpcExecution`

根据 UI `onOpenExecution` 回传的 `target: { kind: 'assignment' | 'reply', id: string }` 从 `OpcRoundState` 中定位对应的派发记录与专家完整回复明细。

- **签名**：`resolveOpcExecution<T>(state: OpcRoundState<T>, target: OpcExecutionTarget): { assignment?: OpcAssignment; reply?: OpcReply<T> } | undefined`
- **查找规则**：
  - `kind: 'assignment'`：通过 `state.assignments[target.id]` 找到派发任务，若已绑定 `replyId` 则一并返回 `state.replies[replyId]`；在专家回复尚未建立前仅返回 `{ assignment, reply: undefined }`。
  - `kind: 'reply'`：通过 `state.replies[target.id]` 找到回复，同时尝试反查对应的首条关联 `assignment`。

### 8. `getCommandToolName`

大小写不敏感地规范化内置命令工具名称；仅当属于 `'BASH'`、`'EXECUTE_SHELL_COMMAND'` 或 `'EXECUTE_PYTHON_CODE'` 时返回标准大写名，否则返回 `undefined`。常用在自定义适配器判断是否走命令工具合并逻辑。

### 9. `parseDetailFrames`

从历史详情 `<data>...</data>` 拼接字符串中稳健切分出所有完整 JSON 帧，**能够忽略 JSON 字符串字面量内包含的转义引号或伪 `</data>` 标签**。

- **签名**：`parseDetailFrames(answer?: string | null): DetailParseResult`
- **返回值**：
  - `frames`：`{ frameIndex, offset, data }[]`（跳过坏帧，保留可恢复帧）。
  - `issues`：`{ code: 'invalid_json' | 'invalid_frame' | 'incomplete_frame', frameIndex, offset }[]`。

### 10. `replayTaskRecords`

批量回放任务接口返回的历史记录列表，自动复用与实时流同一套归并规则恢复每轮状态、回填 `chatAnswerList` 中的追问答案，并将 `files` 按 `fileSource` 分类。

- **签名**：`replayTaskRecords<T = never, TFile = TaskHistoryFile>(records: readonly TaskHistoryRecord<TFile>[], options?: ReplayTaskRecordsOptions<T>): ReplayedTaskRecords<T, TFile>`
- **选项**：
  - `kind?: 'ordinary' | 'opc'`：已知任务类型时建议显式传入（如后台仅落了一帧启动文案尚无完整 OPC 握手帧的进行中任务）；省略时按 `records` 顺序对每轮前 8 帧执行短路探测——命中 `OPC_AGENT_REPLY_START/END`、`OPC_TEAM_SUMMARY`、`WORKER_*`、`opc.run_id/agent_id` 或含 `专家团`/`opc` 的 `STATUS` 帧即判为 `'opc'`，先命中普通消息/子智能体帧则短路为 `'ordinary'`，单轮未知继续下一轮，全未知回退 `'ordinary'`。
  - `mapCustomFrame`：与 `decodeFrame` 复用同一自定义扩展映射。
- **返回值**：`{ kind, rounds, issues }`，其中每个 `round` 包含：
  - `chatId`、`question`、`createTime`、`skillName`（`skillName || skillCode`）、`feedback`、`state`
  - `files`（原始列表）与分类结果：`uploadFiles`（`IN-01` / `OUT-06`）、`outputFiles`（`OUT-01`）、`outputPkgFiles`（`OUT-02`）、`outputSkillPkgFiles`（`OUT-03`）

---

## 核心状态结构速查

| 公共字段（`RoundBase`） | 类型 | 说明 |
| --- | --- | --- |
| `roundKey` | `string` | 轮次唯一键 |
| `status` | `'idle' \| 'running' \| 'success' \| 'uncompleted' \| 'cancelled' \| 'timeout' \| 'error'` | 轮次状态 |
| `completion` | `{ status, message?, durationSeconds? }` | 完成态详情（来自 `TASK_COMPLETED`） |
| `error` | `string` | 错误消息 |
| `referenceList` | `OrdinaryReference[]` | 引用工具返回并解析后的来源组列表 |
| `usage` | `RoundUsage` | 过程累计 token / 时间统计 |
| `pendingQuestion` | `PendingQuestion` | 当前等待用户填写的追问对象；提交 `user.answer` 或轮次结束时清空 |
| `browserUrl` / `browserClosed` | `string` / `true` | 最近打开的浏览器链接 / 显式关闭标记 |

- **`OrdinaryRoundState` 特有字段**：`kind: 'ordinary'`、`contentList`、`activeContentId`、`executionUsage`、`suggestedQuestions`。
- **`OpcRoundState` 特有字段**：`kind: 'opc'`、`timeline`、`replies`、`assignments`、`contentList`（公共追问块）、`summary`（团队总结）、`executionUsage`、`suggestedQuestions`、`customContent`、`runId`。

---

## 处理流式对话

发起一轮时用稳定的 `roundKey` 创建状态，并传入 `kind: 'ordinary'` 或 `kind: 'opc'`。收到 SSE `event.data` 后送入 `decodeFrame`，再按批传给 `reduceRound` 或 `reduceStreamBatch`。

```ts
import {
  createRound,
  decodeFrame,
  reduceRound,
  reduceStreamBatch,
  type RoundState,
} from '@lz19.02/finwork-kit/chat/core-sse';

// 单轮简单归并示例
function applyBatch(previous: RoundState, payloads: readonly unknown[]) {
  const decoded = payloads.map((payload) => decodeFrame(payload));
  const events = decoded.flatMap((result) => (result.ok ? [result.event] : []));
  const issues = decoded.flatMap((result) => (result.ok ? [] : [result.issue]));
  return { ...reduceRound(previous, events), issues };
}

const round = createRound({ kind: 'ordinary', roundKey: 'chat-1' });
const { state, intents, issues } = applyBatch(round, [
  '{"type":"ASSISTANT_MSG_START","id":"msg-1"}',
  '{"type":"ASSISTANT_MSG","id":"msg-1","text_delta":"你好，"}',
  '{"type":"ASSISTANT_MSG_END","id":"msg-1","content":"你好，已完成核对。"}',
  '{"type":"TASK_COMPLETED","status":"success","duration_seconds":3}',
]);

// 多任务攒批 + 结束收尾示例
const opcRound = createRound({ kind: 'opc', roundKey: 'opc-answer-1' });
const batch = reduceStreamBatch(
  [{ taskId: 'task-1', answerId: 'opc-answer-1', state: opcRound, end: { kind: 'input.end', reason: 'closed' } }],
  [{ taskId: 'task-1', answerId: 'opc-answer-1', data: '{"type":"TASK_COMPLETED","status":"success"}' }],
);
```

### 流式归并关键行为

- **文本策略**：`content` 字符串视为完整快照，`text_delta` 按顺序追加并保留空格。普通对话实时流中，旧版协议在结束时可能发送空白 `ASSISTANT_MSG` 快照，SDK 会自动忽略以免覆盖已输出正文。
- **工具合并**：内置命令工具（`BASH` / `EXECUTE_SHELL_COMMAND` / `EXECUTE_PYTHON_CODE`）的 `TOOL_CALL_START` → `TOOL_CALL` → `TOOL_CALL_END` → `TOOL_RESPONSE` 会按 ID / `tool_call_id` 合并为同一个内容块，直接产出可供 `ToolExecutionCard` 渲染的字段。
- **连接结束必传 `input.end`**：即使未收到 `TASK_COMPLETED`，流结束、取消或失败时仍应传 `input.end`（`closed` / `cancelled` / `failed`），以便终止 `activeContentId`、清理未完成生命周期和子智能体/团员状态。

### 提交追问答案

当 `state.pendingQuestion` 存在时，宿主展示交互表单并调用提交接口；接口成功后核对当前快照仍是同一轮次与同一个 `pendingQuestion.id`，再提交 `user.answer`：

```ts
import { reduceRound, type RoundState } from '@lz19.02/finwork-kit/chat/core-sse';

export function applyConfirmedAnswer(
  current: RoundState,
  submitted: { roundKey: string; sourceId: string; optionId?: string; userMessage?: string },
) {
  if (current.roundKey !== submitted.roundKey || current.pendingQuestion?.id !== submitted.sourceId) {
    return current;
  }
  return reduceRound(current, [{
    kind: 'user.answer',
    sourceId: submitted.sourceId,
    optionId: submitted.optionId,
    userMessage: submitted.userMessage,
  }]).state;
}
```

> 传入 `sourceId` 的是 `pendingQuestion.id`（对应协议里的 `id` 与历史记录 `chatAnswerList.chunkId`），注意它与 UI 渲染层生成的内容块 `block.id` 可能不同。

---

## 回放历史对话

```ts
import { replayTaskRecords } from '@lz19.02/finwork-kit/chat/core-detail';

const { kind, rounds, issues } = replayTaskRecords([
  {
    chatId: 'chat-1',
    question: '请汇总处理结果',
    answer:
      '<data>{"type":"ASSISTANT_MSG","content":"汇总已完成"}</data>' +
      '<data>{"type":"TASK_COMPLETED","status":"success"}</data>',
    files: [{ fileId: 'f1', fileName: 'report.xlsx', fileSource: 'OUT-01' }],
  },
]);
```

| 历史场景 | 建议处理方式 |
| --- | --- |
| 空列表或仅有提问尚无回答 | 无 `issues` 时按空历史、待回答或正常轮次渲染（每条 record 生成一轮）。 |
| 存在 `issues` 但仍有可恢复正文/时间线/文件/元数据 | 正常展示已恢复的 `rounds`，用 `chatId`、`recordIndex`、`frameIndex`、`offset`、`code` 上报异常日志。 |
| 存在 `invalid_json` 等 `issues` 且全无任何可恢复内容 | 判定整条记录损坏，展示加载失败提示并提供重试入口。 |

---

## 接入自定义内容

通过 `DecodeFrameOptions.mapCustomFrame`（或 `ReplayTaskRecordsOptions.mapCustomFrame`）可将业务私有协议帧无损引入状态，并在 UI 层 `MessageContentList.renderers` 中按 `type` 渲染。映射到普通对话会进入 `contentList`；若要插入 OPC 指定回复的 `customContent`，在返回对象上附带已存在的 `replyId` 即可。

```ts
import {
  createRound,
  decodeFrame,
  reduceRound,
  type DecodeFrameOptions,
} from '@lz19.02/finwork-kit/chat/core-sse';

type AuditNote = {
  id: string;
  type: 'AUDIT_NOTE';
  auditId: string;
  content: string;
};

const options: DecodeFrameOptions<AuditNote> = {
  mapCustomFrame(frame) {
    if (
      frame.type !== 'AUDIT_NOTE' ||
      typeof frame.id !== 'string' ||
      typeof frame.auditId !== 'string' ||
      typeof frame.content !== 'string'
    ) {
      return undefined;
    }
    return {
      kind: 'content',
      block: { id: frame.id, type: 'AUDIT_NOTE', auditId: frame.auditId, content: frame.content },
    };
  },
};

const round = createRound<AuditNote>({ kind: 'ordinary', roundKey: 'chat-1' });
const result = decodeFrame({ type: 'AUDIT_NOTE', id: 'note-1', auditId: 'audit-1', content: '已复核' }, options);
const next = result.ok ? reduceRound(round, [result.event]).state : round;
```

---

## 支持的标准协议帧速查

`chat/core-sse` 同步导出协议常量单一事实源供宿主与扩展逻辑复用：`CHAT_FRAME_TYPE`、`CHAT_BLOCK_TYPE`、`OPC_WORKER_FRAME_PREFIX`、`SUBAGENT_FRAME_PREFIX`、`OPC_TEAM_ASSIGN_TOOL`、`OPC_AGENT_ROLE`、`ROUND_TERMINAL_STATUSES`、`OPC_REPLY_TERMINAL_STATUSES`、`TASK_FILE_SOURCE`。

| 分类 | 帧 `type` |
| --- | --- |
| 正文、思考与工具（含生命周期） | `ASSISTANT_MSG` / `_START` / `_END`、`THINK_MSG` / `_START` / `_END`、`TOOL_CALL` / `_START` / `_END`、`TOOL_RESPONSE` |
| 共享状态与元数据 | `STATUS`、`PROGRESS`、`ERROR`、`TASK_COMPLETED`、`USAGE_INFO`、`EXECUTION_USAGE`、`SIMULATE_QUESTIONS`、`ASK_USER_QUESTION`、`REFERENCE`、`OPEN_BROWSER`、`CLOSE_BROWSER` |
| 上下文压缩与扩展控制 | `CONTEXT_COMPRESSING`、`CONTEXT_COMPRESSED`、`CONTEXT_COMPRESSED_FAILED`、`CONTEXT_COMPRESSION_FAILED`、`CONVERSATION_SUMMARY`、`OUTPUT_FILES`、`EXCLUDE_FILES`、`TASK_PACKAGE`、`OUTPUT_SKILL_FILES`、`REQUIRE_USER_CONFIRM`、`REQUIRE_EXTERNAL_EXECUTION` |
| 普通对话子智能体 | `SUBAGENT_CREATE`（`_START`/`_END`）、`SUBAGENT_COMPLETE`、`SUBAGENT_USAGE_INFO` 及 `SUBAGENT_*` 前缀的子生命周期帧 |
| OPC 多专家协作 | `OPC_AGENT_REPLY_START`、`OPC_AGENT_REPLY_END`、`OPC_TEAM_SUMMARY`、`OPC_AGENT_LIMIT_REACHED` 及 `WORKER_*` 前缀的专家执行帧 |
