# chat-message-ui Specification

## Purpose

定义 `@lz19.02/finwork-kit/chat/ui` 与 `chat/style.css` 中工具执行卡片 `ToolExecutionCard`、命令工具多状态展示、向后兼容导出保留、折叠面板交互、中性灰度思考扫光以及新增 CSS 主题变量的行为与视觉契约。

## Requirements

### Requirement: 轻量化可折叠工具执行卡片 ToolExecutionCard
`chat/ui` SHALL 导出 `ToolExecutionCard` 组件，采用轻量化可折叠行样式替代高占空边框胶囊：
- 头部展示：`[icon] [label + 单行截断 preview(最长 120 字符并附带 …)] [右旋转箭头]`；当 `isRunning` 为 `true` 时标题文字应用扫光类 `thinkShine`；当 `failed` 为 `true` 时根节点设置 `data-failed` 属性并呈现错误着色（提供低版本静态文字色回退，并在 `@supports (color: color-mix(in srgb, red 50%, white))` 下使用 `color-mix()` 混色增强）。
- 展开内容：遍历 `details` 中非 `null`/`undefined`/空字符串的条目，逐项渲染带标签、单块复制按钮与 `<pre tabIndex={0}>`（最大高度 `240px`）的详情面板；若所有条目均为空则展示无障碍占位 `/`（`role="status"`、`aria-label="暂无详情"`）。
- 复制与交互：支持传入 `onCopy` 回调并在缺省时回退内部剪贴板逻辑；支持受控与非受控展开，点击折叠头时阻止事件冒泡与默认行为以兼容外层复选框行。

#### Scenario: 截断超长预览并支持受控/非受控展开与复制
- **WHEN** 向 `ToolExecutionCard` 传入超过 120 字符或多行 `preview` 及非空 `details` 并点击展开与复制按钮
- **THEN** 头部仅显示首行前 120 字符加 `…`，展开后显示格式化详情文本，点击复制触发 `onCopy` 且不触发外层复选框切换

#### Scenario: 空详情与失败态呈现
- **WHEN** `details` 均为空或传入 `failed={true}`
- **THEN** 展开区域渲染 `role="status"` 的 `/` 占位，失败态根节点包含 `data-failed` 属性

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

### Requirement: 保留旧版 ToolCallMsg 与 ToolCallResponse 公开导出
为保证向后兼容，`chat/ui` SHALL 继续导出 `ToolCallMsg` 与 `ToolCallResponse`（及各自 Props 类型），维持现有属性签名与渲染行为不变。

#### Scenario: 现有消费者显式导入 ToolCallMsg 与 ToolCallResponse
- **WHEN** 外部代码从 `@lz19.02/finwork-kit/chat/ui` 显式导入并使用 `ToolCallMsg` 与 `ToolCallResponse`
- **THEN** 类型检查、静态渲染与既有导出校验全部通过

### Requirement: 折叠面板悬停、思考扫光与新增主题 Token
UI 基础样式与组件 SHALL 满足以下更新：
- **折叠面板**：`MessageCollapse` 的 `ghost` 折叠头使用展开后的 `prefixCls` 兼容属性选择器（`[class$="-collapse-header"], [class*="-collapse-header "]`，不依赖 `:is()`）应用物理边距 `margin-left: -8px`、`margin-right: -8px`（替代 `margin-inline`）、`padding: 4px 8px`、`border-radius: 8px` 及 `hover` 时 `@hover` 背景；`ThinkContent` 标题字号设为 `14px`、颜色 `@secondary`；`TaskCompletedSplit` 去掉标题底部边线、将内容区 `padding-top` 与收起态外下边距收紧至 `8px`，并在内联箭头上添加 `aria-hidden="true"`。
- **思考与运行态扫光动效**：`runningShine.module.less` 将 `@think-cycle-duration` 调整为 `2s`，`.thinkHeading` 提供 `height: 1.5em` 前置回退再叠加 `height: 1lh`（兼容不支持 `lh` 单位的低内核浏览器），`.thinkShine` 在 `@supports ((-webkit-background-clip: text) or (background-clip: text))` 下采用 `110deg` 中性灰度渐变（`@text-disabled 35%` → `@text-title 50%` → `@text-disabled 65%`，`240% 100%`）并同时配置 `-webkit-background-clip: text` 与 `background-clip: text`；运行态扫光 `.runningShine::before` 使用基于 `@info` 的渐变配合 `opacity: 0.2`（不依赖 `color-mix()`）。
- **CSS 变量 Token**：`tokens.less` 新增带默认值的 `@text-title: var(--finwork-text-title, #1f1f1f)`、`@text-disabled: var(--finwork-text-disabled, #8c8c8c)`、`@purple: var(--finwork-purple-color, #d75cff)`、`@info-bg: var(--finwork-info-bg, rgba(22, 119, 255, 0.1))` 与 `@shadow-input: var(--finwork-shadow-input, 0 4px 16px rgba(0, 0, 0, 0.08))`，且编译产物 `dist/chat-ui.css` 不引入未变量化的硬编码违禁字面量，保持通过 `scripts/verify-exports.mjs` 产物检查。

#### Scenario: 未声明新变量的宿主升级后正常显示且产物校验通过
- **WHEN** 宿主仅配置旧版 `--finwork-*` 变量并加载更新后的 `chat/style.css`
- **THEN** `--finwork-text-title`、`--finwork-text-disabled`、`--finwork-purple-color`、`--finwork-info-bg` 与 `--finwork-shadow-input` 回退至安全默认值，且 `pnpm verify:exports` 与 `pnpm verify:consumer` 均通过

### Requirement: SkillOutputCard 统一技能卡片视觉与去扩展名展示
`SkillOutputCard`（包括 `OutputFilesCollapse` 内部渲染的技能卡片）SHALL 统一采用专属技能产出卡片样式与标题规范，不再通过 `isSkillDebugTask` 区分两种外观：
- **属性收敛**：`SkillOutputCardProps` SHALL 移除 `isSkillDebugTask` 属性；默认展示全宽容器（`width: 100%`）、警告语义色边框与 `32px` 警告语义色文件夹图标（`<FolderFilled />`），显式传入 `icon` 时仍以 `icon` 优先。
- **默认去扩展名标题**：未显式传入 `title` 时，可见标题文本 SHALL 去除 `file.fileName` 最后一个扩展名（仅当最后一个 `.` 处于首字符之后且非末位字符时去除，例如 `skill.zip` 显示 `skill`、`a.b.zip` 显示 `a.b`，而 `.env`、`README`、`archive.` 保持原样）；显式传入 `title` 时优先使用 `title`；标题容器的原生 `title` 悬停属性继续保留完整 `file.fileName`。
- **可点击反馈约束**：技能卡片外层容器不设置整卡手型指针，仅内部预览、下载及自定义操作按钮提供交互态。

#### Scenario: 技能卡片默认展示文件夹图标与去扩展名标题
- **WHEN** 渲染 `<SkillOutputCard file={{ fileName: '纪要生成技能.zip' }} />` 或向 `OutputFilesCollapse` 传入 `skillFiles={[{ fileName: 'skill.zip' }]}`
- **THEN** 卡片呈现警告语义色边框与文件夹图标，可见标题分别为 `纪要生成技能` 与 `skill`，且节点原生 `title` 属性仍保留完整文件名

#### Scenario: 多点文件名、隐藏文件、无扩展名与显式 title 边界
- **WHEN** 分别向 `SkillOutputCard` 传入 `a.b.zip`、`.env`、`README`、`archive.` 以及显式 `title="自定义名称"`
- **THEN** 可见标题依次渲染为 `a.b`、`.env`、`README`、`archive.` 与 `自定义名称`

### Requirement: 文件卡片操作区防挤压与技能标题两行截断
文件卡片布局 SHALL 防止超长文件名破坏按钮排版：
- `MessageFileCard` 的操作区始终设置 `flex-shrink: 0`，确保在狭长标题或容器受限时预览、下载及附加操作按钮不被挤压换行或变形。
- `SkillOutputCard` 的可见标题采用 `16px` 字号、允许长无空格字符串断行（`word-break: break-all`）并最多展示 2 行（超出省略）。

#### Scenario: 超长无空格文件名不挤压操作按钮
- **WHEN** 渲染包含超长文件名与多个操作按钮的 `MessageFileCard` 或 `SkillOutputCard`
- **THEN** 编译后的 CSS 中卡片操作区包含 `flex-shrink: 0` 且技能卡片标题区应用两行截断规则

### Requirement: 文件组件文档与示例同步
`docs/examples/message-files.tsx`、`docs/reference/files.md` 与 `docs/reference/overview.md` SHALL 移除 `isSkillDebugTask` 用法说明，更新 `SkillOutputCard` 默认样式与自动去扩展名行为描述。

#### Scenario: 文档站点构建与导出校验通过
- **WHEN** 运行 `pnpm check` 与 `pnpm docs:build`
- **THEN** 类型检查、单测、导出与消费校验以及 dumi 文档构建全部通过

### Requirement: 公共错误通知原语 ChatErrorNotice
`chat/ui` SHALL 导出 `ChatErrorNotice` 组件与 `ChatErrorNoticeProps` 类型（继承 `MessageAppearanceProps`），用于统一渲染回答中断错误提示：
- **输入属性**：支持可选 `title?: ReactNode`（默认 `'回答中断'`）、`message?: ReactNode` 与 `icon?: ReactNode`（默认 `<CloseCircleOutlined aria-hidden="true" />`），以及 `className` 与 `style`。
- **描述文案归一化**：当 `message` 为字符串且 `trim()` 后为空，或 `message` 为 `null`、`undefined`、`false` 时，描述区 SHALL 回退渲染 `'请重试。'`；其他有效文本或 `ReactNode` SHALL 按原样渲染并保留换行与长词换行能力。
- **语义与样式兼容**：基于 Ant Design `Alert`（`type="error"`、`showIcon`）输出 `role="alert"` 容器，样式仅作用于自身挂接的类名及 `prefixCls` 兼容属性选择器（`[class$="-alert"]`、`[class*="-alert "]` 等），并提供低版本静态 hex 颜色回退与 `@supports (color: color-mix(in srgb, red 50%, white))` 主题变量混色增强及 RTL 图标间距镜像，不引入 `:root` 或未变量化禁用颜色字面量。

#### Scenario: 缺省文案回退与自定义标题图标
- **WHEN** 分别渲染 `<ChatErrorNotice message="   " />`、`<ChatErrorNotice />` 与 `<ChatErrorNotice title="连接已断开" message={<span>点击重试</span>} icon={<span data-testid="err-icon" />} />`
- **THEN** 前两者渲染 `role="alert"` 容器并显示标题「回答中断」与兜底描述「请重试。」；后者渲染自定义标题「连接已断开」、自定义节点描述与自定义图标

#### Scenario: 自定义 Ant Design prefixCls 与样式隔离
- **WHEN** 在 `ConfigProvider` 设置 `prefixCls="host"` 时渲染 `ChatErrorNotice`，并检查构建产物 `dist/chat-ui.css`
- **THEN** DOM 类名使用 `host-alert` 且不包含 `ant-alert`，`dist/chat-ui.css` 中 `.chatErrorNotice` 通过属性选择器生效且通过 `scripts/verify-exports.mjs` 静态校验

### Requirement: AiMessage 使用 ChatErrorNotice 替代 Result 错误态
当 `AiMessage` 传入真值 `error` 时，SHALL 在 `children` 与 `output` 之后渲染 `<ChatErrorNotice message={error} />`（替代原有的 Ant Design `Result`），并保持隐藏 `processingIndicator`、`footer` 与 `suggestions` 的状态优先级不变；当 `AiMessage` 内容区中已有前序元素时，`.chatErrorNotice` SHALL 与前序元素保持 `8px` 上间距。

#### Scenario: AiMessage 错误态展示 ChatErrorNotice 并屏蔽尾部运行态
- **WHEN** 渲染 `<AiMessage error="offline" processing footer="FOOTER_SENTINEL" suggestions="SUGGESTION_SENTINEL">正文</AiMessage>`
- **THEN** 页面保留「正文」与带有 `role="alert"`、标题「回答中断」及描述 `offline` 的 `ChatErrorNotice`（不再渲染 `ant-result-error` 或「任务发生错误」），且不渲染 `processingIndicator`、`FOOTER_SENTINEL` 与 `SUGGESTION_SENTINEL`

### Requirement: 消息错误通知文档与导出校验同步
`scripts/verify-exports.mjs` SHALL 将 `ChatErrorNotice` 纳入 `chat/ui` 必选导出清单；`docs/reference/messages.md` 与 `docs/reference/overview.md` SHALL 同步补充 `ChatErrorNotice` API 说明并更新 `AiMessage` 错误态优先级描述。

#### Scenario: 导出验证与消息布局文档保持一致
- **WHEN** 完成实现并运行 `pnpm verify:exports` 与 `pnpm docs:build`
- **THEN** 导出检查确认 `ChatErrorNotice` 可从 `@lz19.02/finwork-kit/chat/ui` 导入且静态渲染成功，文档站包含最新 API 描述且构建通过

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
