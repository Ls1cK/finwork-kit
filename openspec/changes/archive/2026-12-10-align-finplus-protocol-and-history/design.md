## Context

当前 `finwork-kit`（`1.0.0-beta.7`）与宿主 `fin-plus`（`master` 基线 `9b838bf2`）在协议常量组织、缺 `taskType` 历史判型与异常 `TASK_COMPLETED.status` 处理上存在实现分叉。动机与变更范围见 `proposal.md`，行为契约见 `specs/chat-core-protocol/spec.md` 与 `specs/chat-core-detail/spec.md`。

受约束条件影响，所有核心逻辑与新增常量模块必须遵守 `scripts/check-boundaries.mjs` 的零 DOM/React/CSS 边界；同时 UI 组件允许引用 `core-sse` 中的纯 TypeScript 工具/常量模块（如 `src/chat/ui/message/MessageContentItem.tsx` 已直接引用 `../../core-sse/commandTool`）。

## Goals / Non-Goals

**Goals:**
- 在 `src/chat/core-sse/constants.ts` 建立协议常量与基础枚举的单一事实源（SSOT），经 `chat/core-sse` 对外导出并消除 `core-sse`、`core-detail` 与 `ui` 中的重复协议魔法值及重复生命周期正则。
- 在 `decodeFrame` 中按实际作用域收紧 `WORKER_` 与 `SUBAGENT_` 前缀白名单。
- 将 `TASK_COMPLETED` 非法/缺失 `status` 对齐 `fin-plus` OPC 策略（统一归一化为 `'uncompleted'` 且允许后续 `TASK_COMPLETED` 按序覆写）。
- 将 `replayTaskRecords` 的自动判型策略对齐 `fin-plus` 的前 8 帧短路探测语义。

**Non-Goals:**
- 不修改 `fin-plus` 代码，也不在本变更中重构宿主适配器的数据字段映射（如 `durationSeconds` ↔ `duration_seconds`、`lastestChatProgress`、`SyntaxError` 异常判断）。
- 不重构 `MessageContentItem.tsx` 的工具图标/标签映射表，也不调整 `ChatCompletedResultProps.status` 或 `getContentCollapseKey`。
- 不为仅做白名单保留的顶级帧（如 `OPC_AGENT_LIMIT_REACHED`、`REQUIRE_USER_CONFIRM`、`TASK_PACKAGE` 等）新增 reducer 消费逻辑。

## Decisions

### 1. 协议常量模块拆分与导出边界
- **选择**：新增 `src/chat/core-sse/constants.ts` 集中定义并由 `src/chat/core-sse/index.ts` 重新导出：
  - `CHAT_FRAME_TYPE`（完整覆盖基础内容生命周期帧、状态/元数据帧、上下文压缩与兼容别名 `CONTEXT_COMPRESSION_FAILED`、顶级保留控制帧、OPC 帧与 SubAgent 帧）及对应 `ChatFrameType`；
  - `CHAT_BLOCK_TYPE`（归一化/前端归并块类型：`ASSISTANT_MSG`、`THINK_MSG`、`TOOL_CALL`、`TOOL_RESPONSE`、`ASK_USER_QUESTION`、`SUBAGENTS`、`CONTEXT_COMPRESS`）及 `ChatBlockType`；
  - 前缀与特殊常量：`OPC_WORKER_FRAME_PREFIX = 'WORKER_'`、`SUBAGENT_FRAME_PREFIX = 'SUBAGENT_'`、`OPC_TEAM_ASSIGN_TOOL = 'TEAMASSIGN'`、`OPC_AGENT_ROLE`（`leader` / `worker`）、`ROUND_TERMINAL_STATUSES`、`OPC_REPLY_TERMINAL_STATUSES`、`TASK_FILE_SOURCE`（`IN-01`、`OUT-06`、`OUT-01`、`OUT-02`、`OUT-03`）。
- **跨层引用**：`core-detail/index.ts` 通过 `../core-sse/index.js` 或 `../core-sse/constants.js` 复用常量；`src/chat/ui/` 下仅需替换字符串魔法值的文件（`MessageContentItem.tsx`、`MessageContentList.tsx`、`OpcRound.tsx`、`referenceAnchors.ts`）从 `../../core-sse/constants` 导入，避免 UI 反向依赖全量 SSE reducer，同时满足 `check-boundaries.mjs` 静态检查。
- **替代方案**：仅在 `core-sse` 内部私有化常量不对外导出，或拆分多个零散常量文件。未采用原因：宿主适配层（如判断 `ASK_USER_QUESTION`、`OUT-01` 等）同样需要消费一致常量，单一 `constants.ts` 即可清晰覆盖全部协议符号且不会增加构建入口复杂度。

### 2. 前缀白名单收紧与共享生命周期判别
- **选择**：在 `decode.ts` 中将已知帧分为三类独立集合（均基于 `CHAT_FRAME_TYPE` 组装），并导出纯函数 `isContentLifecycleOrResponseFrame(type)` 供 `ordinary.ts`、`opc.ts`、`decode.ts` 共用，移除 `ordinary.ts:479` 手写正则：
  1. `CONTENT_LIFECYCLE_TYPES`：`ASSISTANT_MSG*`、`THINK_MSG*`、`TOOL_CALL*`（`WORKER_` 允许该集合 + `TOOL_RESPONSE`）；
  2. `SUBAGENT_UNSCOPED_TYPES`：`CONTENT_LIFECYCLE_TYPES` + `TOOL_RESPONSE` + `USAGE_INFO`（连同顶级 `SUBAGENT_CREATE` / `_START` / `_END` / `SUBAGENT_COMPLETE` 构成完整 `SUBAGENT_` 允许域）；
  3. `CONVERSATION_TOP_LEVEL_TYPES`：会话级状态、浏览器、追问、压缩、OPC 顶级帧及既有兼容保留帧，明确**禁止**挂载 `WORKER_` / `SUBAGENT_` 前缀。
- **替代方案**：保留 `/^(?:WORKER|SUBAGENT)_/` 对全量 `conversationTypes` 无差别放行。未采用原因：`fin-plus` 提交 `847d72c0` 已明确撤回 `WORKER_OPEN_BROWSER` / `WORKER_CLOSE_BROWSER`，无差别剥离前缀会掩盖非法前缀帧并阻止 `mapCustomFrame` 拦截。

### 3. `TASK_COMPLETED` 归一化与后帧覆写（对齐 FinPlus OPC）
- **选择**：
  - `decode.ts` 移除 `type === 'TASK_COMPLETED' && !isRoundTerminalStatus(frame.status)` 的 `invalid_frame` 拦截；
  - `protocol.ts` 中 `readCompletion(frame)` 改为对非标准或缺失 `frame.status` 返回 `{ status: 'uncompleted', message: readId(frame.message), durationSeconds: readNumber(frame.duration_seconds) }`（始终返回有效 `RoundCompletion`）；
  - `ordinary.ts` 与 `opc.ts` 在处理 `TASK_COMPLETED` 时按到达顺序写入 `status` 与 `completion`（允许后者覆写前者，与 `fin-plus/src/pages/FinWork/store/utils/opc.ts:106-115` 完全一致）；普通轮次继续保留 `frame.content` 在尚无非空 `ASSISTANT_MSG` 时的兜底正文逻辑。
- **替代方案**：对已有终态增加保护锁禁止后续非法 `TASK_COMPLETED` 覆写。未采用原因：用户已明确要求该边界完全遵循 `fin-plus` 现行行为。

### 4. `core-detail` 缺 `taskType` 时的前 8 帧短路探测
- **选择**：用 `detectRecordAnswerMode(answer)` + `hasOpcTaskRecords(records)` 替换 `src/chat/core-detail/index.ts` 的 `hasOpcReplyStart`：
  - 复用 `scanDetailFrames` 逐帧解析前 `MAX_OPC_PROBE_FRAMES = 8` 帧（损坏 JSON 或非对象帧仅计入帧数并继续探测至上限 8 帧）；
  - 参照 `fin-plus/src/pages/FinWork/store/utils/answerHistory.ts:193-267`：优先匹配 OPC 信号（`OPC_AGENT_REPLY_START`、`OPC_AGENT_REPLY_END`、`OPC_TEAM_SUMMARY`、`WORKER_*`、`opc.run_id` / `opc.agent_id` 非空、`STATUS.message` 匹配 `/专家团|\bopc\b/i`）短路返回 `'opc'`；其次匹配普通信号（`THINK_MSG*`、`ASSISTANT_MSG*`、`TOOL_CALL*`、`TOOL_RESPONSE`、`ASK_USER_QUESTION`、`CONTEXT_COMPRESS*`、`SUBAGENT_*`）短路返回 `'ordinary'`；否则继续扫描直到满 8 帧或进入下一条记录；
  - 全批探测仍为 `'unknown'` 时默认回退 `'ordinary'`；若调用方传入 `options.kind` 则跳过探测。
- **替代方案**：全量扫描所有记录或仅保留 `OPC_AGENT_REPLY_START` 锚点。未采用原因：无法兼容缺失开始帧的旧记录，且与 `fin-plus` 短路语义不一致。

## Risks / Trade-offs

- **既有单测契约调整** → `tests/core-sse.test.mjs`、`tests/core-opc.test.mjs` 与 `tests/core-detail.test.mjs` 中针对“非法 `TASK_COMPLETED` 判 `invalid_frame` 丢弃”及“首帧为残缺 `OPC_AGENT_REPLY_START` 判为 `ordinary`”的旧断言将失效；在 `tasks.md` 中同步更新这些测试用例以反映对齐后的新契约，同时保留“多轮中第 1 轮仅普通 `STATUS`、第 2 轮出现 OPC 帧判为 `opc`”及“先普通正文后 OPC 帧判为 `ordinary`”的既有校验场景。
- **非法 `TASK_COMPLETED` 不再产出 `issue`** → 由于不再于 `decodeFrame` 阻断非法 `status`，`replayTaskRecords` 与 `reduceStreamBatch` 的 `issues` 不再上报该帧；调用方若依赖该事件仍可在 `completion.status === 'uncompleted'` 中识别，必要时可在后续版本再行评估附加诊断字段。
- **既有兼容顶级帧继续未消费** → `PROGRESS`、`OPC_AGENT_LIMIT_REACHED`、`REQUIRE_USER_CONFIRM` 等帧继续通过 `decodeFrame` 而不产生块，这保留了向后兼容，但也意味着 `mapCustomFrame` 不会收到它们；在 `constants.ts` 与 `decode.ts` 中显式分组注释标明其当前语义边界。
