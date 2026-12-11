## Why

在将 `fin-plus` 核心 Chat 能力按方案 C（保留 `Message` 宿主外壳并将原生 `RoundState` 直接挂载至 AI 消息）完整迁移到 `@lz19.02/finwork-kit` 前，经比对线上已验证的 `fin-plus` 实现，确认 `finwork-kit/chat/ui` 仍存在两项前置缺口：缺失交互式追问输入组件 `UserQuestionInput` 且对话内追问回显 `AskUserQuestionContent` 视觉偏离线上版本，以及 `OpcExpertPanel` 任务切换器、OPC 状态工具、命令工具折叠键与 `RandomNumAvatar` 导出等细节与 `fin-plus` 线上行为存在差异。先在 `finwork-kit` 补齐并同步上述能力，可确保后续宿主直接按原生 `RoundState` 接入时零视觉与交互回归。

## What Changes

- **新增交互式追问输入组件 `UserQuestionInput` 并对齐对话内回答回显**：
  - 在 `chat/ui` 新增并导出纯 props 驱动的 `UserQuestionInput`（以及 props 类型 `UserQuestionInputProps`、`UserQuestionSubmitPayload`），保留 `fin-plus` 线上已验证的数字键 `1..N` 快速选择选项、`~`/`\`` 聚焦输入框快捷键及提示语、`submittingRef` 防连击锁、提交失败回滚选中态及圆角阴影容器，不引入 Store 或请求服务依赖。
  - 从 `chat/ui` 导出 `UserQuestionAnswerPreview` 并由 `AskUserQuestionContent` 复用；按 `fin-plus` 线上版本对齐视觉与样式：卡片底色改用 `@info` 10% 语义浅蓝（`--finwork-info-bg` 配合静态 rgba 回退与 `@supports` `color-mix()`）、只读选项补充 `pointer-events: none; cursor: default` 与精确间距、文本回答框右侧补充置灰发送图标插槽（默认 `SendOutlined`，支持 `sendIcon` prop 覆盖）。
- **同步 `OpcExpertPanel` 任务切换器与 OPC 状态工具至 `fin-plus` 线上版本**：**BREAKING**
  - 将 `OpcExpertPanel` 任务栏切换器由 `Select` 替换为 `fin-plus` 线上验证的 `Dropdown` + `Button`（`#01` 编号、单行截断标题、`DownOutlined` 旋转箭头、`CheckOutlined` 选中态、`aria-haspopup="menu"`、`aria-expanded` 与 `getPopupContainer` 父容器挂载），并同步专家选择器无边框样式与面板间距。
  - 在 `chat/ui`（OPC 模块）新增并导出与 `fin-plus` `presentation.ts` 对齐的纯函数 `getOpcExpertStatus`（含 `cancelled` → `'已中断'`、非流式无回复 → `'无结束记录'`、结合 `assignment.result` 判定）与 `getOpcExecutionTarget`，避免宿主重复维护。
- **对齐其余核心 Chat UI 细节**：
  - `MessageContentItem` 对命中的命令工具（`getCommandToolName`）改用 `getContentKey(item)` 读取与回传折叠状态，与 `fin-plus` `CommandExecution` 对齐；普通非命令工具、思考块与子智能体仍保持 `getContentCollapseKey(item)`。
  - 从 `chat/ui` 公开导出已有内部组件 `RandomNumAvatar`（含 `RandomNumAvatarProps`），供宿主自定义 `SubAgentListItem` 时直接复用。
  - 核对并对齐 `TaskCompletedSplit` / `MessageCollapse`（收起态底部 `8px` 外边距与标题风格）与 `OutputFilesCollapse` 展示细节。

## Non-goals

- 不修改 `fin-plus` 仓库中的任何代码或配置（`fin-plus` 方案 C 迁移将在本变更落地并出包后独立推进）。
- 不修改 `chat/core-sse` 与 `chat/core-detail` 的协议归并逻辑（保留现有 `align-finplus-protocol-and-history` 协议成果；实施本变更前应先将未提交的协议对齐改动独立提交）。
- 不将宿主业务状态、API 请求、埋点、花名字典（`nameDict`）或非核心 Chat 的 `VirtualCodeViewer` / `UserGuideDocViewer` 内部工具迁入 `finwork-kit`。

## Capabilities

### New Capabilities
<!-- 无独立新建能力；所有新增导出均属于既有 chat-message-ui 与 chat-opc-ui 契约演进。 -->

### Modified Capabilities
- `chat-message-ui`: 新增 `UserQuestionInput`、导出对齐 `fin-plus` 视觉的 `UserQuestionAnswerPreview` 与 `RandomNumAvatar`、新增 `--finwork-info-bg` / `--finwork-shadow-input` 主题 Token，并将命令工具折叠键对齐为 `getContentKey`。
- `chat-opc-ui`: 将 `OpcExpertPanel` 任务切换器由 `Select` 同步为 `fin-plus` 线上 `Dropdown` + `Button` 实现，新增导出 `getOpcExpertStatus`（含 `'已中断'` / `'无结束记录'`）与 `getOpcExecutionTarget`，并同步更新文档与示例。

## Impact

- **UI 源码与样式**：`src/chat/ui/tokens.less`、`src/chat/ui/message/UserQuestionInput.tsx`（新增）、`src/chat/ui/message/Content.tsx`、`src/chat/ui/message/MessageContentItem.tsx`、`src/chat/ui/message/RandomNumAvatar.tsx`、`src/chat/ui/message/index.ts`、`src/chat/ui/message/message.module.less`、`src/chat/ui/opc/OpcExpertPanel.tsx`、`src/chat/ui/opc/presentation.ts`（或 `OpcIdentity.tsx`）、`src/chat/ui/opc/index.ts`、`src/chat/ui/opc/opc.module.less`。
- **兼容性提示**：
  - `OpcExpertPanel` 任务切换器 DOM 结构由 Antd `Select` 变更为 `Dropdown` + `Button`（`aria-haspopup="menu"`，移除原 `[aria-label="选择任务"]` 的 `.ant-select` 形态），依赖旧 `Select` DOM 选择器的单测需同步调整。
  - `MessageContentItem` 命令工具折叠 key 从 `getContentCollapseKey(item)` 调整为 `getContentKey(item)`，仅影响受控传参 `contentExpandedMap` 时命令工具的键名。
- **测试、校验与文档**：`scripts/verify-exports.mjs`、`tests/message-ui.test.mjs`、`docs/reference/content.md`、`docs/reference/opc.md`、`docs/sdk/components.md`、`docs/examples/message-content.tsx`、`docs/examples/opc-conversation.tsx`。
