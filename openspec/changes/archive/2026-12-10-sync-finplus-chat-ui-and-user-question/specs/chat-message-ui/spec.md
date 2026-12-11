## ADDED Requirements

### Requirement: 交互式追问输入组件 UserQuestionInput
`chat/ui` SHALL 新增并导出纯 props 驱动的交互式追问输入组件 `UserQuestionInput`（及 `UserQuestionInputProps`、`UserQuestionSubmitPayload` 类型），完整复现 `fin-plus` 线上已验证的交互与防错行为而不耦合宿主 Store 或请求服务：
- **输入契约**：接收 `question`（兼容 `PendingQuestion` 的 `{ question, options, user_input? }` 结构）、`onSubmit: (answer: { optionId?: string; userMessage?: string }) => Promise<void> | void`，以及可选的 `sendIcon?: ReactNode`、`onError?: (error: unknown) => void`、`enableShortcuts?: boolean`（默认 `true`）、`className` 与 `style`。
- **交互与防重复提交**：点击选项或按下 `1..N` 快捷键提交 `{ optionId }`；当 `user_input.enabled` 为 `true` 时渲染输入框与发送按钮，支持 Enter 或点击有效发送图标提交非空去首尾空白的 `{ userMessage }`。提交过程中通过本地同步锁阻止连击重复触发并禁用选项与输入；若 `onSubmit` 抛出或 reject，自动回滚选中选项，触发 `onError`（缺省时通过 Ant Design `message.error` 提示失败）并恢复可交互状态。
- **键盘快捷键与作用域保护**：当 `enableShortcuts` 为 `true` 且组件挂载时，`~` / `` ` `` 键聚焦文本输入框，`1..options.length` 键直接提交对应选项；当键盘事件目标位于 `INPUT`、`TEXTAREA` 或 `isContentEditable` 元素内时忽略快捷键，并在界面展示对应的快捷键提示文案。
- **样式兼容**：采用 CSS Modules + `--finwork-*` 主题 Token（含圆角、边框、阴影与选项高亮），Ant Design 覆盖选择器保持前缀无关（`[class$="-..."]` / `[class*="-... "]`），不向 `dist/chat-ui.css` 引入 `.ant-*`、`:root`、`#1890ff` 或 `#a30030` 字面量。

#### Scenario: 选项提交、防连击与失败回滚
- **WHEN** 用户点击 `UserQuestionInput` 中的某个选项或按数字快捷键 `1`，且 `onSubmit` 返回处于 pending 随后 reject 的 Promise
- **THEN** 请求期间组件禁用选项与输入并拦截重复提交，reject 后回滚选中状态并恢复可交互，同时调用 `onError`（或展示默认错误提示）

#### Scenario: 快捷键聚焦与输入框内豁免
- **WHEN** 启用 `user_input.enabled` 后在页面非输入焦点按下 `~`，随后在输入框内键入数字 `1` 并按 Enter
- **THEN** `~` 聚焦输入框；输入框内键入 `1` 不会误触发选项提交，按 Enter 后以去首尾空白的 `{ userMessage }` 调用 `onSubmit`

### Requirement: 对话内追问回答记录组件 UserQuestionAnswerPreview 与 AskUserQuestionContent 对齐 FinPlus
`chat/ui` SHALL 导出 `UserQuestionAnswerPreview`（及 `UserQuestionAnswerPreviewProps`）并由 `AskUserQuestionContent` 复用（同时支持可选 `sendIcon?: ReactNode`，且 `MessageContentItem` / `MessageContentList` SHALL 接收并透传 `sendIcon?: ReactNode` 给内置 `AskUserQuestionContent`），使其视觉与行为对齐 `fin-plus` 线上版本：
- 当 `answer?.optionId` 与去首尾空白后的 `answer?.userMessage` 均为空时返回 `null`。
- 回显卡片底色使用 `@info` 10% 语义浅蓝背景（通过 `@info-bg` 提供静态 rgba 安全回退并在 `@supports (color: color-mix(in srgb, red 50%, white))` 下使用 `color-mix()` 混色），避免宿主主色覆盖时卡片误染为主色调。
- 只读选项使用圆角胶囊底色、`padding: 0 16px`、`pointer-events: none` 与 `cursor: default`，并保持选中态单选圆圈使用 `@info` 着色；当存在 `userMessage` 时在禁用输入框右侧展示置灰发送图标插槽（默认 `SendOutlined`）。

#### Scenario: 问答回显在自定义文本与无有效回答时的呈现与列表透传
- **WHEN** 分别传入 `{ optionId: 'opt-1', userMessage: '  补充内容  ' }` 与 `{ optionId: undefined, userMessage: '   ' }` 给 `AskUserQuestionContent` / `UserQuestionAnswerPreview`，或通过 `MessageContentList` 渲染含 `userAnswer.userMessage` 的 `ASK_USER_QUESTION` 并传入自定义 `sendIcon`
- **THEN** 前者渲染选中只读项、禁用文本框（值 `'补充内容'`）及右侧发送图标；后者返回 `null`；通过 `MessageContentList` 渲染时自定义 `sendIcon` 完整透传至回显卡片

### Requirement: 公开导出 RandomNumAvatar
`chat/ui` SHALL 从公开入口导出 `RandomNumAvatar` 组件（及 `RandomNumAvatarProps` 类型），`RandomNumAvatarProps` SHALL 继承 `MessageAppearanceProps`（`className`、`style`）并支持可选 `num?: number` 与 `fallback?: ReactNode`：
- 当 `num` 为有限数字时，保持对 `num`（0–299 取模）确定性黑白头像 SVG 渲染，并将 `className` 与 `style` 合并到渲染元素上（默认 `width: '1em'; height: '1em'`），供宿主自定义 `SubAgentListItem` 或子智能体抽屉直接复用；
- 当 `num` 缺失、非有限数或生成异常时，回退渲染 `fallback`（未传则返回 `null`）。

#### Scenario: 宿主导入渲染 RandomNumAvatar 并处理外观属性与回退
- **WHEN** 外部消费者从 `@lz19.02/finwork-kit/chat/ui` 导入 `RandomNumAvatar` 并分别传入有效 `num` 搭配 `className`/`style`，以及缺失或 `NaN` 的 `num` 搭配 `fallback`
- **THEN** 有效数值渲染带 `data:image/svg+xml`、指定 `className` 与合并 `style` 的头像；缺失或非有限数值渲染 `fallback`（未传时返回空）

## MODIFIED Requirements

### Requirement: MessageContent 扩展字段与内置工具渲染升级
`MessageContent` 类型 SHALL 扩展可选字段 `returncode?: number | string`、`stdout?: string`、`stderr?: string`、`error?: string`、`inputComplete?: boolean`、`responseReceived?: boolean`、`inputEnded?: boolean`。`MessageContentItem` 内置渲染逻辑 SHALL 升级如下：
- **命令工具（`TOOL_CALL` / `TOOL_RESPONSE` 命中 `getCommandToolName`）**：统一使用 `ToolExecutionCard` 渲染（Python 使用 `FunctionOutlined`，Shell/Bash 使用 `CodeOutlined`）；按生命周期呈现状态标题（运行中：`正在输入参数` / `等待执行结果`；已收到响应：`(命令|代码)执行完成` 或 `(命令|代码)执行失败`）；当存在 `error`、非 `'success'`/`'completed'` 的 `state`、或非零数字型 `returncode` 时判定为失败；详情区按顺序汇总 `command`/`code`、剩余 `input` 字段及去重后的 `output` / `stdout` / `stderr` / `error`。命令工具受控折叠查找与回传键 SHALL 使用 `getContentKey(item)`（对齐 `fin-plus` `CommandExecution`），而非命令工具、思考块与子智能体仍保持 `getContentCollapseKey(item)`。
- **其他工具（`TOOL_CALL`）**：使用 `ToolExecutionCard` 渲染（`mcp__*` 使用 `ApiOutlined` 并保留 `正在调用 MCP` / `调用 MCP 完成` 文案，其他通用工具回退 `ToolOutlined` 与工具名）；非命令 `TOOL_RESPONSE` 保持隐藏，业务工具图标与中文文案仍交由宿主 `renderers` 覆盖。

#### Scenario: 命令工具各生命周期状态与失败判定
- **WHEN** `MessageContentItem` 渲染 `EXECUTE_PYTHON_CODE` 或 `BASH` 条目，分别处于「无 `input` 且流式」、「已有 `input` 且等待结果」、「已收到结果且 `returncode: 1`」三种状态
- **THEN** 标题依次显示「正在输入参数」、「等待执行结果」、「代码执行失败」/「命令执行失败」，且失败态附带 `data-failed` 与去重后的 `stderr`/`output` 详情

#### Scenario: 命令工具与普通工具分别沿用对应的折叠键策略
- **WHEN** 向 `MessageContentItem` 传入 `contentExpandedMap` 与 `onContentExpandedChange`，分别点击 `BASH` 命令工具与非命令工具折叠头
- **THEN** `BASH` 使用 `getContentKey(item)` 读写并回调展开状态，非命令工具使用 `getContentCollapseKey(item)` 读写并回调展开状态

#### Scenario: MCP 与通用工具保留现有文案与宿主扩展点
- **WHEN** 渲染 `mcp__finance__quote` 与自定义 `renderers` 未覆盖的 `READ_FILE`
- **THEN** 前者显示 `ApiOutlined` 与 MCP 状态文案，后者通过 `ToolExecutionCard` 回退渲染 `ToolOutlined` 及 `input`/`output`；若宿主传入 `renderers.TOOL_CALL` 则优先执行宿主渲染

### Requirement: 折叠面板悬停、思考扫光与新增主题 Token
UI 基础样式与组件 SHALL 满足以下更新：
- **折叠面板**：`MessageCollapse` 的 `ghost` 折叠头使用展开后的 `prefixCls` 兼容属性选择器（`[class$="-collapse-header"], [class*="-collapse-header "]`，不依赖 `:is()`）应用物理边距 `margin-left: -8px`、`margin-right: -8px`（替代 `margin-inline`）、`padding: 4px 8px`、`border-radius: 8px` 及 `hover` 时 `@hover` 背景；`ThinkContent` 标题字号设为 `14px`、颜色 `@secondary`；`TaskCompletedSplit` 去掉标题底部边线、将内容区 `padding-top` 与收起态外下边距收紧至 `8px`，并在内联箭头上添加 `aria-hidden="true"`。
- **思考与运行态扫光动效**：`runningShine.module.less` 将 `@think-cycle-duration` 调整为 `2s`，`.thinkHeading` 提供 `height: 1.5em` 前置回退再叠加 `height: 1lh`（兼容不支持 `lh` 单位的低内核浏览器），`.thinkShine` 在 `@supports ((-webkit-background-clip: text) or (background-clip: text))` 下采用 `110deg` 中性灰度渐变（`@text-disabled 35%` → `@text-title 50%` → `@text-disabled 65%`，`240% 100%`）并同时配置 `-webkit-background-clip: text` 与 `background-clip: text`；运行态扫光 `.runningShine::before` 使用基于 `@info` 的渐变配合 `opacity: 0.2`（不依赖 `color-mix()`）。
- **CSS 变量 Token**：`tokens.less` 新增带默认值的 `@text-title: var(--finwork-text-title, #1f1f1f)`、`@text-disabled: var(--finwork-text-disabled, #8c8c8c)`、`@purple: var(--finwork-purple-color, #d75cff)`、`@info-bg: var(--finwork-info-bg, rgba(22, 119, 255, 0.1))` 与 `@shadow-input: var(--finwork-shadow-input, 0 4px 16px rgba(0, 0, 0, 0.08))`，且编译产物 `dist/chat-ui.css` 不引入未变量化的硬编码违禁字面量，保持通过 `scripts/verify-exports.mjs` 产物检查。

#### Scenario: 未声明新变量的宿主升级后正常显示且产物校验通过
- **WHEN** 宿主仅配置旧版 `--finwork-*` 变量并加载更新后的 `chat/style.css`
- **THEN** `--finwork-text-title`、`--finwork-text-disabled`、`--finwork-purple-color`、`--finwork-info-bg` 与 `--finwork-shadow-input` 回退至安全默认值，且 `pnpm verify:exports` 与 `pnpm verify:consumer` 均通过
