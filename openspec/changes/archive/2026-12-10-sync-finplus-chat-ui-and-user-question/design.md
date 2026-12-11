## Context

- 动机见 [proposal.md](./proposal.md)。
- **仓内前置条件**：当前 `finwork-kit` 工作区仍包含未提交的 `align-finplus-protocol-and-history` 协议改动。实施本变更前应先收口提交该协议变更，确保协议演进与本轮 UI 对齐提交边界清晰。
- **下游集成背景**：`fin-plus` 将采用 Store 方案 C（保留 `Message` 宿主外壳，在 AI 消息直接挂载原生 `RoundState`）消费 `finwork-kit`。因此 `chat/ui` 需补齐完整的追问交互（`UserQuestionInput` + 对话内回答回显），并将已有组件细微行为同步至 `fin-plus` 线上已验证版本。

## Goals / Non-Goals

**Goals:**
- 在 `chat/ui` 新增无业务依赖的 `UserQuestionInput` 组件与 `UserQuestionAnswerPreview` 组件，并使 `AskUserQuestionContent` 视觉与结构完全对齐 `fin-plus` 线上实现。
- 将 `OpcExpertPanel` 任务选择器、`getOpcExpertStatus` / `getOpcExecutionTarget`、命令工具折叠键与 `RandomNumAvatar` 导出对齐 `fin-plus` 线上实现，且保持组件 props 签名向后兼容。
- 确保编译产物 `dist/chat-ui.css` 持续通过 `scripts/verify-exports.mjs` 的无硬编码色值、无 `:root`、无 `.ant-*` 前缀约束。

**Non-Goals:**
- 不修改 `fin-plus` 仓库任何文件；不调整 `chat/core-sse` 与 `chat/core-detail` 协议逻辑。
- 不引入业务请求（`answerUserQuestion`）、全局 Store、`useTrack` 埋点、花名字典（`nameDict`）或非核心 Chat 预览工具。

## Decisions

### 1. `UserQuestionInput` 与 `UserQuestionAnswerPreview` 的 Props 契约与解耦边界
- **方案**：在 `src/chat/ui/message/UserQuestionInput.tsx` 导出 `UserQuestionInput` 与 `UserQuestionAnswerPreview`（[Content.tsx](./../../src/chat/ui/message/Content.tsx) 中的 `AskUserQuestionContent` 改为直接委托 `UserQuestionAnswerPreview`），保持完全受控/props 驱动：
  - `question: Pick<PendingQuestion, 'question' | 'options' | 'user_input'>`（兼容 `PendingQuestion`、也支持任意结构等价对象）；
  - `onSubmit: (answer: { optionId?: string; userMessage?: string }) => Promise<void> | void`；
  - `sendIcon?: ReactNode`（默认渲染 `<SendOutlined aria-hidden="true" />`，宿主可传入自定义 `<SendIcon />`）；
  - `onError?: (error: unknown) => void`（缺省回退 Antd `message.error('回答发送失败，请重试')`）；
  - `enableShortcuts?: boolean`（默认 `true`）。
- **快捷键与竞态保护**：沿用 `fin-plus` `submittingRef` 同步防重锁 + `try/finally` 重置；快捷键监听过滤 `HTMLInputElement`、`HTMLTextAreaElement` 与 `isContentEditable`，`1..options.length` 提交选项、`~`/`\`` 聚焦文本输入框；`onSubmit` 异常时重置 `selectedOptionId` 并通知 `onError`。
- **替代方案**：由宿主在 `fin-plus` 保留 `UserQuestionInput`。否决原因：追问卡片与回显卡片共用同一套选项胶囊、输入框和颜色 Token，统一在 `finwork-kit` 维护可消除双端样式漂移。

### 2. 前缀无关 Ant Design 覆盖与安全 CSS Token 映射
- **约束**：`scripts/verify-exports.mjs` 禁止 `dist/chat-ui.css` 中出现 `.ant-btn`、`:root`、`#1890ff`、`#a30030`；同时 `tokens.less` 中 `@info` 为 `var(--finwork-info-color, ...)` 字符串，Less 的 `fade(@info, 10%)` 在编译期无法对 CSS 变量求值。
- **方案**：
  - 在 `src/chat/ui/tokens.less` 新增 `@info-bg: var(--finwork-info-bg, rgba(22, 119, 255, 0.1))` 与 `@shadow-input: var(--finwork-shadow-input, 0 4px 16px rgba(0, 0, 0, 0.08))`。
  - `.questionPreview` 默认使用 `background: @info-bg`，并在 `@supports (color: color-mix(in srgb, red 50%, white))` 下当宿主未覆盖 `--finwork-info-bg` 时自动与 `@info` 混色（或直接由 `color-mix(in srgb, @info 10%, transparent)` 派生并允许 `--finwork-info-bg` 覆写），确保无论低版本内核还是现代浏览器均呈现浅蓝提示底色而不受主色 `#A30030` 污染。
  - `UserQuestionInput` / `UserQuestionAnswerPreview` / `OpcExpertPanel` 内所有 Antd 内部类（`btn`、`radio`、`radio-wrapper`、`input`、`select`、`dropdown-menu`）均使用 `[class$="-..."], [class*="-... "]` 属性选择器，保证任意 `prefixCls` 宿主生效。

### 3. `OpcExpertPanel` 任务切换器由 `Select` 同步为 `Dropdown` + `Button`
- **方案**：保留 `OpcExpertPanelProps` 现有签名不变（`members`、`memberId`、`onMemberChange`、`tasks`、`taskId`、`onTaskChange`、`status`、`headerAction`、`scrollRef`、`contentRef`、`children`），内部任务选择器改为与 `fin-plus` [OpcExpertSpace/index.tsx](../../fin-plus/src/pages/FinWork/components/Chat/WorkspaceDrawer/OpcExpertSpace/index.tsx) 一致的 Antd `Dropdown` + `Button`（`aria-haspopup="menu"`、`aria-expanded`、`#01` 编号、`CheckOutlined`、`getPopupContainer`），专家 `Select` 同步 `bordered={false}`、`dropdownMatchSelectWidth={false}` 与 `menuItemSelectedIcon={<CheckOutlined aria-hidden="true" />}`。
- **替代方案**：同时保留 `Select` 通过 prop 切换两种外观。否决原因：与 `fin-plus` 线上版本对齐后不需要双套菜单实现，避免增加维护分支。

### 4. `getOpcExpertStatus` 与 `getOpcExecutionTarget` 归属 `chat/ui`
- **方案**：在 `src/chat/ui/opc/` 新增 `presentation.ts`（或并入 `OpcIdentity.tsx`）并由 `chat/ui` 导出 `getOpcExpertStatus` 与 `getOpcExecutionTarget`，将 `cancelled` 文案对齐为 `'已中断'`，非流式缺回复对齐为 `'无结束记录'`。
- **理由**：两函数包含中文展示文案且面向 UI 状态标签，放在 `chat/ui` 而不放入无语言文案的 `chat/core-sse` 最符合分层边界。

### 5. 命令工具折叠键与 `RandomNumAvatar` / 其余细节对齐
- **命令工具折叠键**：在 `src/chat/ui/message/MessageContentItem.tsx` 中，当 `getCommandToolName` 命中时，以 `getContentKey(item)` 作为 `contentExpandedMap` 与 `onContentExpandedChange` 的键（与 `fin-plus` `CommandExecution` 一致）；其余类型保持 `getContentCollapseKey(item)`。
- **`RandomNumAvatar` 导出**：直接从 `src/chat/ui/message/index.ts` 重新导出 `RandomNumAvatar` 与 `RandomNumAvatarProps`，零打包体积增量。
- **`TaskCompletedSplit` / `OutputFilesCollapse` 核对**：逐项复核 `TaskCompletedSplit` 折叠态外边距、标题样式及 `OutputFilesCollapse` 时间格式化在边界输入下的行为，有微小出入一并在本变更收口。

## Risks / Trade-offs

- **[Breaking Test Selector] `OpcExpertPanel` DOM 变更** → 将任务选择器从 `Select` 改为 `Dropdown` + `Button` 后，原有的 `[aria-label="选择任务"]` `.ant-select` 结构会变为 `button[aria-haspopup="menu"]`。需同步更新 `tests/message-ui.test.mjs` 中的对应断言及 `docs/sdk/components.md` 说明。
- **[Breaking Controlled Key] 命令工具折叠键变更** → 仅影响向 `MessageContentList` / `MessageContentItem` 显式传入 `contentExpandedMap` 的宿主；本仓库 `tests/message-ui.test.mjs` 需补充成对校验，下游 `fin-plus` 接入时刚好与原 `CommandExecution` 行为无缝衔接。
- **[Color-Mix Support] 低内核浏览器 `@info` 10% 混色** → 通过 `--finwork-info-bg` 静态 rgba 回退 + `@supports (color: color-mix(...))` 增强解决，避免产生透明底或硬编码禁词。
