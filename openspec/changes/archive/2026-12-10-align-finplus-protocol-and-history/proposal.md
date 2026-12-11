## Why

在接入 `@lz19.02/finwork-kit`（`1.0.0-beta.7`）并与 `fin-plus`（`master` 基线 `9b838bf2`）对照现有录制与历史记录时，确认存在两处解析行为差异与一处协议维护差异：缺少 `taskType` 时的 OPC 历史判型标准不同、非法/缺失 `TASK_COMPLETED.status` 被严格丢弃、以及帧类型与文件来源码以字符串魔法值散落各层。对齐 `fin-plus` 当前最新处理语义并收敛协议常量单一事实源（SSOT），可消除历史旧记录/异常帧回放偏差，同时降低新增协议帧时的遗漏风险。

## What Changes

- **收敛协议常量与类型单一事实源（SSOT）并收紧前缀白名单**：
  - 在 `chat/core-sse` 新增集中常量模块并对外导出帧类型、内容块类型、协议前缀（`WORKER_`、`SUBAGENT_`）、角色、终态枚举、特殊工具名（`TEAMASSIGN`）及历史文件来源码（`TASK_FILE_SOURCE`），替换解码、归并、历史回放与 UI 层散落的魔法值与重复正则。
  - 收紧 `decodeFrame` 的前缀白名单：`WORKER_` 仅作用于 worker 内部内容与工具帧，不再放行 `WORKER_OPEN_BROWSER` 等会话级帧；`SUBAGENT_` 仅作用于子智能体支持的帧；其余顶级已知控制/扩展帧保持向后兼容。
- **对齐非法或缺失 `TASK_COMPLETED.status` 的归一化与覆写语义**：**BREAKING**
  - `decodeFrame` 不再将缺省或非标准 `status` 的 `TASK_COMPLETED` 帧拦截为 `invalid_frame`；`readCompletion` 将非法或缺失状态统一归一化为 `'uncompleted'` 并保留 `message` 与 `durationSeconds`；`reduceOrdinaryRound` 与 `reduceOpcRound` 对齐 `fin-plus` OPC 处理方式，消费每次到达的 `TASK_COMPLETED` 并允许后者覆写前置终态（普通轮次同步保留 `content` 兜底正文）。
- **对齐缺 `taskType` 时的 OPC 历史短路探测行为**：**BREAKING**
  - 当 `replayTaskRecords` 未显式传入 `options.kind` 时，以对齐 `fin-plus` `hasOpcTaskRecords` 的前 8 帧短路探测替换原有必须命中完整 `OPC_AGENT_REPLY_START` 的判型逻辑，按轮次顺序识别 OPC 强/弱信号（`OPC_AGENT_REPLY_START/END`、`OPC_TEAM_SUMMARY`、`WORKER_*`、`opc.run_id/agent_id`、`STATUS` 专家团文案）与普通帧早退信号，兼容只有摘要或状态提示的历史旧记录，同时防止普通正文混入 OPC 关键字导致的误判。

## Non-goals

- 不修改 `fin-plus` 仓库中的任何代码或配置。
- 不变更 `RoundState` / `OrdinaryBlock` / `OpcRoundState` 与宿主 `Message` 的外部数据结构映射（仍由宿主适配层承接）。
- 不引入 `lastestChatProgress` 业务投影、`SyntaxError` 抛错策略、埋点、分享、预览下载权限或技能包关联等宿主业务能力。
- 不在本变更中重构 UI 内置工具图标/标签字典、`ChatCompletedResultProps.status` 或 `getContentCollapseKey`。
- 不为 `OPC_AGENT_LIMIT_REACHED`、`REQUIRE_USER_CONFIRM` 等既有保留识别的顶级帧新增 reducer 消费逻辑。

## Capabilities

### New Capabilities
- `chat-core-detail`: 定义 `@lz19.02/finwork-kit/chat/core-detail` 缺 `taskType` 时的 OPC 历史前 8 帧短路探测契约与文件来源码分类常量复用约束。

### Modified Capabilities
- `chat-core-protocol`: 新增协议常量单一事实源（SSOT）导出与使用规范、收紧 `WORKER_` / `SUBAGENT_` 前缀白名单，并将 `TASK_COMPLETED` 非法/缺失 `status` 从 `invalid_frame` 拒绝调整为归一化 `'uncompleted'` 消费与后帧覆写行为。

## Impact

- **Core 与 UI 源码**：`src/chat/core-sse/constants.ts`（新增）、`src/chat/core-sse/index.ts`、`decode.ts`、`protocol.ts`、`answer.ts`、`ordinary.ts`、`opc.ts`、`src/chat/core-detail/index.ts`，以及 `src/chat/ui/message/MessageContentItem.tsx`、`MessageContentList.tsx`、`src/chat/ui/opc/OpcRound.tsx`、`src/chat/ui/markdown/referenceAnchors.ts`。
- **兼容性提示**：
  - 依赖 `decodeFrame({ type: 'TASK_COMPLETED', status: 'bogus' })` 返回 `invalid_frame` 或依赖先前终态不被后续非法 `TASK_COMPLETED` 覆写的调用方及单测，将变为接收 `'uncompleted'` 归一化结果。
  - `WORKER_` / `SUBAGENT_` 加在会话级帧名（如 `WORKER_OPEN_BROWSER`、`SUBAGENT_TASK_COMPLETED`）上的输入将由已知帧改为返回 `unknown_frame`（可由 `mapCustomFrame` 拦截）。
  - 缺 `taskType` 且首帧即出现不完整 `OPC_AGENT_REPLY_START`、`OPC_TEAM_SUMMARY` 或 `STATUS(专家团...)` 的历史记录，自动判型将从 `'ordinary'` 变为 `'opc'`。
- **测试、校验与文档**：`scripts/verify-exports.mjs`、`tests/core-sse.test.mjs`、`tests/core-opc.test.mjs`、`tests/core-detail.test.mjs`、`docs/sdk/overview.md`。
