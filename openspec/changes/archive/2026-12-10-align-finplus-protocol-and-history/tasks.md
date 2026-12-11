## 1. 协议常量单一事实源（SSOT）收敛

- [x] 1.1 新增 `src/chat/core-sse/constants.ts` 并在 `src/chat/core-sse/index.ts` 重新导出：集中定义 `CHAT_FRAME_TYPE`（含基础内容生命周期帧、状态/元数据帧、上下文压缩及兼容别名 `CONTEXT_COMPRESSION_FAILED`、顶级保留控制帧、OPC 帧、SubAgent 帧）及 `ChatFrameType`，`CHAT_BLOCK_TYPE` 及 `ChatBlockType`，`OPC_WORKER_FRAME_PREFIX`、`SUBAGENT_FRAME_PREFIX`、`OPC_TEAM_ASSIGN_TOOL`、`OPC_AGENT_ROLE`、`ROUND_TERMINAL_STATUSES`、`OPC_REPLY_TERMINAL_STATUSES` 与 `TASK_FILE_SOURCE`。
- [x] 1.2 更新 `src/chat/core-sse/decode.ts`、`protocol.ts`、`answer.ts`、`ordinary.ts`、`opc.ts`：全部改用共享协议常量与生命周期判别纯函数，移除散落的帧类型/块类型/前缀/`TEAMASSIGN` 字符串字面量及 `ordinary.ts` 末尾重复的生命周期正则。
- [x] 1.3 更新 `src/chat/core-detail/index.ts` 与 UI 引用点（`src/chat/ui/message/MessageContentItem.tsx`、`src/chat/ui/message/MessageContentList.tsx`、`src/chat/ui/opc/OpcRound.tsx`、`src/chat/ui/markdown/referenceAnchors.ts`）：改用 `CHAT_FRAME_TYPE` / `CHAT_BLOCK_TYPE` / `OPC_TEAM_ASSIGN_TOOL` / `TASK_FILE_SOURCE` 常量。

## 2. 解码白名单收紧与 `TASK_COMPLETED` 归一化

- [x] 2.1 更新 `src/chat/core-sse/decode.ts`：收紧 `WORKER_`（仅允许内容生命周期帧 + `TOOL_RESPONSE`）与 `SUBAGENT_`（仅允许 `CREATE*`、`COMPLETE`、`USAGE_INFO`、内容生命周期帧与 `TOOL_RESPONSE`）前缀白名单，确保 `WORKER_OPEN_BROWSER`、`SUBAGENT_TASK_COMPLETED` 等返回 `unknown_frame`（或交由 `mapCustomFrame`）；保留顶级兼容控制/扩展帧白名单并添加分组注释。
- [x] 2.2 更新 `src/chat/core-sse/decode.ts`、`protocol.ts`、`ordinary.ts`、`opc.ts`：移除 `decodeFrame` 对 `TASK_COMPLETED.status` 的 `invalid_frame` 拦截；`readCompletion` 将缺失或非标准 `status` 归一化为 `'uncompleted'` 并保留 `message` 与 `durationSeconds`；`reduceOrdinaryRound` 与 `reduceOpcRound` 按到达顺序写入 `status` 与 `completion`（允许后续 `TASK_COMPLETED` 覆写前置终态）。

## 3. `core-detail` 缺 `taskType` 历史判型对齐

- [x] 3.1 更新 `src/chat/core-detail/index.ts`：用对齐 `fin-plus` `hasOpcTaskRecords` 的 `detectRecordAnswerMode`（最多扫描前 `MAX_OPC_PROBE_FRAMES = 8` 帧，按 OPC 强/弱信号、普通帧早退信号及未知轮次继续探测）替换 `hasOpcReplyStart`，并保持显式 `options.kind` 优先与全未知回退 `'ordinary'` 语义。

## 4. 单测与导出校验更新

- [x] 4.1 更新 `scripts/verify-exports.mjs`：在 Node ESM 零 DOM 隔离消费检查中验证新增协议常量导出及基础取值。
- [x] 4.2 更新 `tests/core-sse.test.mjs` 与 `tests/core-opc.test.mjs`：调整非法/缺失 `TASK_COMPLETED.status` 断言为归一化 `'uncompleted'` 与后帧覆写行为；补充 `WORKER_` / `SUBAGENT_` 越界前缀返回 `unknown_frame` 及与 `mapCustomFrame` 协作的测试用例。
- [x] 4.3 更新 `tests/core-detail.test.mjs`：同步首帧即不完整 `OPC_AGENT_REPLY_START`、`OPC_TEAM_SUMMARY` 与 `STATUS`（含 `专家团`/`opc` 文案）判为 `'opc'` 的用例，保留「先普通正文后 OPC 帧判为 `'ordinary'`」「首轮普通 `STATUS`、次轮 OPC 判为 `'opc'`」及超过 8 帧截断用例，并补充非法 `TASK_COMPLETED.status` 历史回放验证。

## 5. 文档与全量验证

- [x] 5.1 更新 `docs/sdk/overview.md`：同步 `decodeFrame` 对 `TASK_COMPLETED` 的归一化与前缀白名单说明、`replayTaskRecords` 前 8 帧短路探测说明，以及新增协议常量导出列表。
- [x] 5.2 运行 `pnpm check`（含 `typecheck`、`check:boundaries`、`test`、`build:lib`、`verify:exports`、`verify:consumer`）与 `pnpm docs:build`，确认全部通过。
