## ADDED Requirements

### Requirement: 协议常量与类型单一事实源（SSOT）
`chat/core-sse` SHALL 集中定义并导出协议常量及对应联合类型（包括协议帧类型、前端归并内容块类型、协议前缀 `WORKER_` 与 `SUBAGENT_`、OPC 角色 `leader`/`worker`、派发工具名 `TEAMASSIGN`、轮次终态列表、OPC 回复终态列表与历史文件来源码），供 `chat/core-sse`、`chat/core-detail` 与 `chat/ui` 内部共享复用，同时保持核心模块零 DOM/React 依赖边界。

#### Scenario: 核心子路径导出协议常量且保持零 DOM 依赖
- **WHEN** 在无 DOM 的 Node ESM 环境中从 `@lz19.02/finwork-kit/chat/core-sse` 导入协议常量与终态集合并校验类型及取值
- **THEN** 所有导出的帧类型、块类型、前缀、角色、终态与文件来源码常量值准确可用，且 `pnpm check:boundaries` 保持通过

#### Scenario: 解码与归并模块不再保留独立硬编码协议字符串
- **WHEN** 对话帧在 `decodeFrame`、普通轮次归并、OPC 轮次归并、历史回放与 UI 块类型分发间流转
- **THEN** 各模块统一引用单一事实源常量及共享生命周期识别辅助函数，不重复维护独立帧名集合或手写等价生命周期正则

### Requirement: WORKER_ 与 SUBAGENT_ 前缀白名单收紧
`decodeFrame` SHALL 按实际作用域校验带前缀的协议帧：
1. `WORKER_` 前缀仅 SHALL 匹配 worker 回复内支持的内容与工具帧（`ASSISTANT_MSG`、`THINK_MSG`、`TOOL_CALL` 及其 `_START`/`_END` 变体，以及 `TOOL_RESPONSE`）。
2. `SUBAGENT_` 前缀仅 SHALL 匹配子智能体支持帧（`CREATE`、`CREATE_START`、`CREATE_END`、`COMPLETE`、`USAGE_INFO` 以及上述内容生命周期帧与 `TOOL_RESPONSE`）。
3. 将 `WORKER_` 或 `SUBAGENT_` 加在会话级控制或元数据帧（如 `OPEN_BROWSER`、`CLOSE_BROWSER`、`TASK_COMPLETED`、`CONTEXT_COMPRESSING`）上时，`decodeFrame` SHALL 不再将其作为内置已知帧放行，而是交由 `mapCustomFrame` 或返回 `{ ok: false, issue: { code: 'unknown_frame', frameType } }`。
4. 既有顶级已知但暂未在 reducer 产出内容块的扩展/控制帧（如 `PROGRESS`、`CONVERSATION_SUMMARY`、`OUTPUT_FILES`、`EXCLUDE_FILES`、`TASK_PACKAGE`、`OUTPUT_SKILL_FILES`、`REQUIRE_USER_CONFIRM`、`REQUIRE_EXTERNAL_EXECUTION`、`OPC_AGENT_LIMIT_REACHED`）与压缩失败拼写别名 `CONTEXT_COMPRESSION_FAILED` SHALL 继续作为已知顶级帧通过校验，保持向后兼容。

#### Scenario: 拒绝带 WORKER_ 或 SUBAGENT_ 前缀的会话级帧
- **WHEN** 向 `decodeFrame` 传入 `WORKER_OPEN_BROWSER`、`WORKER_CLOSE_BROWSER`、`SUBAGENT_TASK_COMPLETED` 或 `SUBAGENT_CONTEXT_COMPRESSING`（未配置 `mapCustomFrame`）
- **THEN** `decodeFrame` 返回 `{ ok: false, issue: { code: 'unknown_frame', frameType } }`

#### Scenario: 允许合法作用域内的 WORKER_、SUBAGENT_ 与兼容顶级帧
- **WHEN** 向 `decodeFrame` 传入 `WORKER_TOOL_CALL_START`、`SUBAGENT_USAGE_INFO`、`SUBAGENT_CREATE_END` 或 `OPC_AGENT_LIMIT_REACHED`
- **THEN** `decodeFrame` 返回 `{ ok: true, event: { kind: 'frame', ... } }`

### Requirement: 非法或缺失 TASK_COMPLETED.status 的归一化与覆写消费
`decodeFrame`、`reduceOrdinaryRound` 与 `reduceOpcRound` SHALL 对齐 `fin-plus` 处理方式，不再将缺失或非标准 `status` 的 `TASK_COMPLETED` 帧拦截为 `invalid_frame`：
1. `decodeFrame` 对任何包含合法 `type: 'TASK_COMPLETED'` 的帧 SHALL 正常解码为 `FrameEvent`。
2. 解析 `TASK_COMPLETED` 时，若 `frame.status` 属于合法终态（`'success' | 'uncompleted' | 'cancelled' | 'timeout' | 'error'`）SHALL 原样保留；若缺失或为非标准值（如 `'finished'`、`'bogus'`），SHALL 统一归一化为 `'uncompleted'`，并保留有效 `message`（非空字符串）与 `durationSeconds`（有限数字）。
3. 普通轮次与 OPC 轮次每次收到 `TASK_COMPLETED` 帧时，SHALL 按顺序写入最新的 `status` 与 `completion`（允许后续到达的 `TASK_COMPLETED` 覆写前置终态，普通轮次同步保留 `frame.content` 兜底正文逻辑）。

#### Scenario: 缺失或非标准 status 的 TASK_COMPLETED 归一化为 uncompleted 并保留元数据
- **WHEN** 普通或 OPC 轮次依次解码并归并 `{ type: 'TASK_COMPLETED', status: 'bogus', message: '完成异常', duration_seconds: 5 }` 或 `{ type: 'TASK_COMPLETED', message: 'waiting' }`
- **THEN** `decodeFrame` 返回 `{ ok: true }`，轮次状态与 `completion.status` 均归一化为 `'uncompleted'`，且 `completion.message` 与 `completion.durationSeconds` 完整保留

#### Scenario: 后续到达的 TASK_COMPLETED 按顺序覆写前置终态
- **WHEN** 同一轮次先收到 `{ type: 'TASK_COMPLETED', status: 'success', duration_seconds: 3 }`，随后又收到 `{ type: 'TASK_COMPLETED', status: 'bogus', message: 'fallback' }`
- **THEN** 轮次最终 `status` 与 `completion.status` 更新为 `'uncompleted'`，`completion.message` 更新为 `'fallback'`
