---
title: SDK 概览
description: 全面介绍 chat/core-sse 与 chat/core-detail 全部 10 个核心业务函数、状态结构与标准协议帧。
---

# SDK 概览

SDK 将一条条协议消息整理成一轮回答的状态快照 `RoundState`。实时流从 `chat/core-sse` 开始，已保存的历史记录从 `chat/core-detail` 开始。两个入口都可以在浏览器和 Node ESM 中运行，不依赖 React、DOM 或 CSS。

## 逐帧查看一轮回答

点击「下一步」，观察同一条正文如何从空白变成完整句子。勾选「模拟缺少 TASK_COMPLETED」再直接收尾，可以看到同样的正文对应不同的任务状态。示例使用固定数据，不连接服务。

<code src="../examples/round-steps.tsx"></code>

| 收到什么 | 状态变化 | 页面如何响应 |
| --- | --- | --- |
| `STATUS`，状态为 `started` | `status` 从 `idle` 变为 `running` | 应用自行维护连接中的提示。有些流会直接发送正文，省略此帧 |
| `ASSISTANT_MSG_START` 和两条增量 | `activeContentId` 指向同一块，`content` 依次累积 | 更新这一块，保留前面的文本和空格 |
| `ASSISTANT_MSG_END` | 用本帧完整正文替换累计值，示例中活动块清空 | 停止这一段的打字效果，后面仍可能有其他块 |
| `TASK_COMPLETED` | 写入 `status` 和 `completion`，输入仍未关闭 | 可以读取终态文案和耗时，继续接收尾帧 |
| 应用送入 `input.end` | 关闭输入。此前没有终态时，正常关闭得到 `uncompleted` | 保存最终快照，下一轮重新创建状态 |

## 选择处理入口

- **单轮实时流**用 `decodeFrame(event.data)` 解码，再把成功事件交给 `reduceRound`。
- **多任务或攒批刷新**用 `reduceStreamBatch`，直接传原始 `data`。它会自行解码，不要把上一步的 `event` 再传进去。
- **历史记录**用 [replayTaskRecords](/sdk/overview#回放历史对话)。只想检查原始帧时用 `parseDetailFrames`。
- **已经拿到状态**可以跳到[对接组件](/sdk/components)，按 `state.kind` 选择普通回答或 OPC 时间线。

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

按事件顺序推进单轮状态，返回更新结果和浏览器操作意图。SDK 不修改 `previous`，没有变化时可能复用原状态引用。请将返回的整个 `state` 用于下一次归并，避免只保留正文而丢失工具和内容的关联信息。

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
  - `updates`：仅包含状态引用变化的 `{ taskId, answerId, state }`，不能用数组下标与 `targets` 配对，请按 `taskId` 和 `answerId` 查找。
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
| `completion?` | `RoundCompletion` | 仅在收到 `TASK_COMPLETED` 后提供。关闭输入可以改变 `status`，不会补造完成帧 |
| `error?` | `string` | 错误消息。普通对话的 `ERROR` 会写入此字段，不能只在 `status === 'error'` 时读取 |
| `referenceList?` | `readonly OrdinaryReference[]` | 按 `referenceId` 更新的来源组 |
| `usage?` / `executionUsage?` | `RoundUsage` | 分别来自 `USAGE_INFO` 和 `EXECUTION_USAGE` 的用量快照，展示总量时不要逐帧相加 |
| `pendingQuestion?` | `PendingQuestion` | 等待用户作答的追问，匹配的答案写回或关闭输入后清空 |
| `browserUrl?` / `browserClosed?` | `string` / `true` | 本轮打开的地址或显式关闭标记，二者都缺失时本轮未改变浏览器状态 |
| `suggestedQuestions?` | `readonly string[]` | 推荐的下一轮问题，与需要回答的 `pendingQuestion` 分开处理 |

两种状态都有 `contentList`。普通对话的列表含正文、工具、思考和追问等，`activeContentId` 指向当前活动块，`inputClosed` 标记输入关闭。OPC 的列表只放公共追问块，正文和工具在 `replies` 中，通过 `timeline` 和 `assignments` 组织，`inputEnded` 标记输入关闭。

---

## 处理流式对话

每轮只创建一次初始状态。下面演示两种独立用法。单轮处理时传入去掉 SSE 外层 `data:` 前缀后的内容，多任务处理时给原始数据附上连接建立时记录的任务和回答 ID。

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
const finalState = reduceRound(state, [{ kind: 'input.end', reason: 'closed' }]).state;
// finalState.status === 'success'，finalState.contentList[0].content === '你好，已完成核对。'

// 多任务攒批 + 结束收尾示例
const opcRound = createRound({ kind: 'opc', roundKey: 'opc-answer-1' });
const batch = reduceStreamBatch(
  [{ taskId: 'task-1', answerId: 'opc-answer-1', state: opcRound, end: { kind: 'input.end', reason: 'closed' } }],
  [{ taskId: 'task-1', answerId: 'opc-answer-1', data: '{"type":"TASK_COMPLETED","status":"success"}' }],
);
```

### 连接结束时如何处理缓冲区

| `end.reason` | `reduceStreamBatch` 对该轮本批帧的处理 | 此前没有终态时的结果 |
| --- | --- | --- |
| `closed` | 按顺序归并缓冲区剩余的帧，再关闭输入 | 保留尾帧带来的终态，仍无终态才设为 `uncompleted` |
| `cancelled` | 丢弃本批尚未提交的帧，保留之前已展示的内容 | `cancelled` |
| `failed` | 同样丢弃未提交帧，可用 `end.error` 传入错误说明 | `error` |

例如，最后一条 `TASK_COMPLETED` 已入队但尚未刷新时，应把它和 `end` 放在同一次批处理中。若先用空数组关闭，再提交尾帧，SDK 会忽略迟到的帧。直接使用 `reduceRound` 时事件按数组顺序执行，取消或失败前需由调用方清掉尚未提交的缓冲帧。

即便 `updates` 为空，也要单独检查 `issues` 和 `intents`。例如同一地址再次触发 `OPEN_BROWSER` 时，状态可能没有变化，仍会产生操作意图。执行前请校验任务与回答仍然有效。

### 流式归并关键行为

- **文本策略**：`content` 字符串视为完整快照，`text_delta` 按顺序追加并保留空格。同一帧两者都有时优先读取 `content`。普通实时流对已有正文后的仅含空白且长度大于零的 `ASSISTANT_MSG` 快照做了兼容保护，空字符串和 `_END` 帧不适用。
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

一次传入**同一个任务**的记录，按从早到晚的顺序排列。所有记录共用一个 `kind`，不同任务应分开调用。每条记录至少有 `chatId` 和 `question`，`answer` 是多段 `<data>JSON</data>` 拼成的字符串。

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

本例得到一轮 `ordinary` 回答。`rounds[0].state.contentList[0].content` 为“汇总已完成”，`rounds[0].outputFiles[0].fileName` 为 `report.xlsx`，`issues` 为空。回放会自动关闭每轮输入，后续追问或新任务应另建实时轮次。

### 恢复已答追问和跨轮信息

- 回显追问时，在对应记录的 `chatAnswerList` 中提供 `{ chatId: 'chat-1', chunkType: 'ASK_USER_QUESTION', chunkId: 'format', optionId: 'table' }`。其中 `chunkId` 要匹配原始提问帧的 `id`，自由输入用 `userMessage`。同一个 `chunkId` 只取第一条匹配记录。
- 历史回放不会触发实时浏览器操作。若需恢复最后的页面地址，按记录顺序读取 `state.browserUrl`，遇到 `browserClosed` 则清空，两者都没有就保留上一轮地址。
- 输出文件来自记录的 `files` 数组，分类结果见[文件展示](/reference/files)。只有 `OUTPUT_FILES` 帧时不会自动生成文件列表。

### 定位异常帧

`recordIndex` 和 `frameIndex` 从 0 开始，`offset` 指向这一帧在 `answer` 中的起始位置。比如第二帧 JSON 损坏时，检查 `issues` 中 `frameIndex === 1` 的条目，并继续使用其余有效帧。

| 诊断码 | 检查内容 |
| --- | --- |
| `invalid_json` | JSON 是否被截断、重复序列化或混入传输前缀 |
| `invalid_frame` | 顶层是否为对象，`type` 是否为非空字符串，自定义块是否包含合法的 `id` 和 `type` |
| `incomplete_frame` | 历史串中是否缺少闭合标签 |
| `unknown_frame` | 协议类型是否已支持，私有类型是否注册了 `mapCustomFrame` |

以下是应用可以采用的展示策略。SDK 返回诊断信息，是否提示失败由应用决定。

| 历史场景 | 建议处理方式 |
| --- | --- |
| 空列表或仅有提问尚无回答 | 无 `issues` 时按空历史、待回答或正常轮次渲染（每条 record 生成一轮）。 |
| 存在 `issues` 但仍有可恢复正文/时间线/文件/元数据 | 正常展示已恢复的 `rounds`，用 `chatId`、`recordIndex`、`frameIndex`、`offset`、`code` 上报异常日志。 |
| 存在 `invalid_json` 且全无任何可恢复内容 | 判定整条记录损坏，展示加载失败提示并提供重试入口。 |

---

## 接入自定义内容

`mapCustomFrame` 只处理有合法 `type` 且 SDK 未识别的帧。实时解码、批处理和历史回放应复用同一个映射函数。要改变内置消息的显示方式，请使用 [MessageContentList.renderers](/reference/content) 。

| 返回的自定义事件 | 保存位置 |
| --- | --- |
| 普通对话，不带 `replyId` | `state.contentList`，相同 `id` 和 `type` 的块会更新 |
| OPC，不带 `replyId` | 追加到 `state.customContent` |
| OPC，带已存在的 `replyId` | 追加到 `state.replies[replyId].customContent`，由应用决定在详情中的展示位置 |

普通对话带 `replyId`，或 OPC 指向不存在的回复时，该块会被忽略。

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

**解码成功只说明 SDK 识别该类型。** `PROGRESS`、`CONVERSATION_SUMMARY`、`OUTPUT_FILES`、`EXCLUDE_FILES`、`TASK_PACKAGE`、`OUTPUT_SKILL_FILES`、`REQUIRE_USER_CONFIRM`、`REQUIRE_EXTERNAL_EXECUTION` 和 `OPC_AGENT_LIMIT_REACHED` 目前只做类型识别。需要这些信息时，应用可在传入归并器前读取原始帧。

`chat/core-sse` 导出的协议常量包括 `CHAT_FRAME_TYPE`、`CHAT_BLOCK_TYPE`、`OPC_WORKER_FRAME_PREFIX`、`SUBAGENT_FRAME_PREFIX`、`OPC_TEAM_ASSIGN_TOOL`、`OPC_AGENT_ROLE`、`ROUND_TERMINAL_STATUSES`、`OPC_REPLY_TERMINAL_STATUSES`、`TASK_FILE_SOURCE`。

| 分类 | 帧 `type` |
| --- | --- |
| 正文、思考与工具（含生命周期） | `ASSISTANT_MSG` / `_START` / `_END`、`THINK_MSG` / `_START` / `_END`、`TOOL_CALL` / `_START` / `_END`、`TOOL_RESPONSE` |
| 共享状态与元数据 | `STATUS`、`PROGRESS`、`ERROR`、`TASK_COMPLETED`、`USAGE_INFO`、`EXECUTION_USAGE`、`SIMULATE_QUESTIONS`、`ASK_USER_QUESTION`、`REFERENCE`、`OPEN_BROWSER`、`CLOSE_BROWSER` |
| 上下文压缩与扩展控制 | `CONTEXT_COMPRESSING`、`CONTEXT_COMPRESSED`、`CONTEXT_COMPRESSED_FAILED`、`CONTEXT_COMPRESSION_FAILED`、`CONVERSATION_SUMMARY`、`OUTPUT_FILES`、`EXCLUDE_FILES`、`TASK_PACKAGE`、`OUTPUT_SKILL_FILES`、`REQUIRE_USER_CONFIRM`、`REQUIRE_EXTERNAL_EXECUTION` |
| 普通对话子智能体 | `SUBAGENT_CREATE`（`_START`/`_END`）、`SUBAGENT_COMPLETE`、`SUBAGENT_USAGE_INFO` 及 `SUBAGENT_*` 前缀的子生命周期帧 |
| OPC 多专家协作 | `OPC_AGENT_REPLY_START`、`OPC_AGENT_REPLY_END`、`OPC_TEAM_SUMMARY`、`OPC_AGENT_LIMIT_REACHED` 及 `WORKER_*` 前缀的专家执行帧 |
