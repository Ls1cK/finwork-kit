# chat-core-detail Specification

## Purpose

定义 `@lz19.02/finwork-kit/chat/core-detail` 在缺少 `taskType` 时的历史记录轮次判型规则（对齐 `fin-plus` 的前 8 帧短路探测语义），以及任务历史附件分类对共享文件来源码常量的复用契约。

## Requirements

### Requirement: 缺 taskType 时的 OPC 历史前 8 帧短路探测
当调用 `replayTaskRecords(records, options)` 且未显式提供 `options.kind` 时，系统 SHALL 按 `records` 顺序逐轮执行最多前 8 帧的短路探测以决定整批历史记录的 `kind`：
1. 若某轮在前 8 帧内首先命中以下任一 **OPC 信号**，SHALL 立即中止扫描并判定整批 `kind` 为 `'opc'`：
   - 帧类型为 `OPC_AGENT_REPLY_START`、`OPC_AGENT_REPLY_END`、`OPC_TEAM_SUMMARY`，或以 `WORKER_` 开头；
   - 或帧的 `opc` 对象中包含非空（`trim()` 非空）的 `run_id` 或 `agent_id`；
   - 或帧类型为 `STATUS` 且 `message` 字符串匹配 `/专家团|\bopc\b/i`。
2. 若某轮在前 8 帧内未先命中 OPC 信号而命中以下任一 **普通信号**，SHALL 立即判定整批 `kind` 为 `'ordinary'`（防止普通回复正文中提及 OPC 字样或混杂帧触发误判）：
   - `THINK_MSG` / `_START` / `_END`、`ASSISTANT_MSG` / `_START` / `_END`、`TOOL_CALL` / `_START` / `_END`、`TOOL_RESPONSE`、`ASK_USER_QUESTION`、`CONTEXT_COMPRESSING`、`CONTEXT_COMPRESSED`、`CONTEXT_COMPRESSED_FAILED`、`CONTEXT_COMPRESSION_FAILED`，或以 `SUBAGENT_` 开头的帧。
3. 若单条记录为空、无帧、或前 8 帧均未命中上述两类信号（如仅有普通 `STATUS` 帧或损坏帧），该轮探测结果为未知，系统 SHALL 继续探测后续 `records`；全部未知时默认回退 `'ordinary'`。
4. 若调用方显式传入 `options.kind`（`'ordinary'` 或 `'opc'`），系统 SHALL 直接使用该值而不执行探测。

#### Scenario: 仅包含 OPC_TEAM_SUMMARY 或专家团 STATUS 的旧记录判为 opc
- **WHEN** 未传入 `options.kind`，历史记录仅包含 `{ type: 'OPC_TEAM_SUMMARY', leader_final: '总结' }` 或 `{ type: 'STATUS', status: 'started', message: '正在启动专家团...' }`
- **THEN** `replayTaskRecords` 返回 `kind: 'opc'` 且完整保留摘要与状态

#### Scenario: 普通正文后出现 OPC 帧时按前帧普通信号短路判为 ordinary
- **WHEN** 未传入 `options.kind`，单条记录依次包含 `THINK_MSG_START`、`ASSISTANT_MSG`（内容含 `OPC_AGENT_REPLY_START` 字样）以及后续 `OPC_AGENT_REPLY_START`
- **THEN** 探测在首个普通帧即短路为 `'ordinary'`，整批 `replayTaskRecords` 返回 `kind: 'ordinary'`

#### Scenario: 首轮未知而后续轮次命中 OPC 信号时判为 opc
- **WHEN** 未传入 `options.kind`，第 1 条记录仅含普通 `{ type: 'STATUS', status: 'started' }`，第 2 条记录包含 `OPC_AGENT_REPLY_START` 或 `WORKER_ASSISTANT_MSG`
- **THEN** 第 1 条记录探测结果为未知并继续探测第 2 条记录，最终 `replayTaskRecords` 返回 `kind: 'opc'`

#### Scenario: 单个记录超过 8 帧无有效信号时停止该轮继续扫描
- **WHEN** 未传入 `options.kind`，某条记录前 8 帧均为非信号的通用状态或损坏 JSON 帧，第 9 帧才出现 `OPC_AGENT_REPLY_START`
- **THEN** 该轮在前 8 帧后停止探测，若无其他轮次命中 OPC 信号则回退返回 `kind: 'ordinary'`

#### Scenario: 显式传入 options.kind 覆盖自动探测
- **WHEN** 传入仅含 OPC 帧的历史记录且同时指定 `{ kind: 'ordinary' }`，或传入空记录且指定 `{ kind: 'opc' }`
- **THEN** `replayTaskRecords` 返回的 `kind` 严格等于显式传入的 `options.kind`

### Requirement: 历史文件来源码复用共享常量
`replayTaskRecords` 按 `fileSource` 分类提取 `uploadFiles`、`outputFiles`、`outputPkgFiles` 与 `outputSkillPkgFiles` 时，SHALL 复用 `chat/core-sse` 导出的文件来源码常量（`IN-01`、`OUT-06`、`OUT-01`、`OUT-02`、`OUT-03`），不单独硬编码来源码字面量。

#### Scenario: 分类提取各类历史附件保持行为不变
- **WHEN** 传入包含 `IN-01`、`OUT-06`、`OUT-01`、`OUT-02`、`OUT-03` 及其他未知 `fileSource` 的记录
- **THEN** `uploadFiles` 包含 `IN-01` 与 `OUT-06`，`outputFiles`、`outputPkgFiles`、`outputSkillPkgFiles` 分别匹配 `OUT-01`、`OUT-02`、`OUT-03`
