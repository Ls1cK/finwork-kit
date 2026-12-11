# chat-opc-ui Specification

## Purpose

定义 `@lz19.02/finwork-kit/chat/ui` 中 OPC 协作组件的演进契约，包括 `OpcStatus` 仅图标模式、`OpcTimelineEntry` 结构与样式升级、`OpcAnswer` 时间线内页脚与处理中插槽，以及对现有调用方的向后兼容。

## Requirements

### Requirement: OpcStatus 支持可选状态与 iconOnly 模式
`OpcStatusProps` 的 `status` 与 `label` SHALL 改为可选属性，并新增 `iconOnly?: boolean`：
- 当 `iconOnly` 为 `true` 时，隐藏文本标签与右侧箭头（`.stateActionIconOnly`），当 `status` 缺省时图标回退为 `FileSearchOutlined`。
- 提供 `action` 时继续保留 `Tooltip`（`title="查看任务详情"`）与无障碍 `aria-label`（按是否存在 `label` 拼接）。
- 非 `iconOnly` 模式下缺失 `label` 时回退显示 `'查看任务详情'`；保留原有完整 `status` + `label` 调用方式不变。

#### Scenario: iconOnly 仅图标触发详情入口
- **WHEN** 渲染 `<OpcStatus status="running" label="执行中" iconOnly action={{ member: '写作专家', onClick }} />` 或省略 `status` 与 `label` 的 `<OpcStatus iconOnly action={{ member: '写作专家', onClick }} />`
- **THEN** 按钮仅渲染状态图标（缺省时为 `FileSearchOutlined`），不渲染文字标签与右箭头，点击触发 `onClick` 且带有完整 `aria-label`

### Requirement: OPC 时间线条目结构与视觉升级
`OpcTimeline` / `OpcRound` SHALL 支持以下演进同时保持既有字段兼容：
- **派发节点（`dispatch`）**：`OpcTimelineEntry`（`kind: 'dispatch'`）支持可选 `name?: string` 与 `avatarUrl?: string`，时间线左侧轨道图标渲染 `<OpcAvatar role="leader" src={entry.avatarUrl} />`（取代旧灰底 `ApartmentOutlined`），卡片主标题显示 `entry.name || '团长'`、角色标签显示「团长」、下方显示「任务派发」副标题；`OpcDispatch.status` 改为可选，各派发任务行右侧以 `iconOnly` 模式渲染 `OpcStatus`。
- **团长节点（`leader`）**：在保留 `content?: string` 与 `isStreaming?: boolean` 的基础上，新增可选 `process?: ReactNode`、`conclusion?: ReactNode`、`processTitle?: ReactNode`、`processExpanded?: boolean`、`defaultProcessExpanded?: boolean`、`onProcessExpandedChange?: (expanded: boolean) => void`。当存在 `process` 时，若 `isStreaming` 为 `true` 则直接平铺展示 `process`；若非流式则将其包裹在 `TaskCompletedSplit` 或 `MessageCollapse`（`destroyInactivePanel`）内，并在下方展示 `conclusion`（或回退 `content`）。
- **团员汇报节点（`report`）**：在保留 `content?: string` 与 `note?: string` 的基础上，新增可选 `contents?: readonly { id: string; content: string; isStreaming?: boolean }[]` 且 `status` 改为可选；移除默认固定的「团员」角标（若需兼容可通过可选 `roleLabel` 控制或留空），并为 `.reportBody` 应用纵向 `flex` + `12px` 间距。
- **角色标签与状态标记兼容着色**：团长与派发卡片中的 `.eventRole` 提供低版本静态浅紫底与文字色回退，并在 `@supports (color: color-mix(in srgb, red 50%, white))` 下使用基于 `@purple` 的 `color-mix()` 混合增强；状态标记 `.state` 使用 `:not([data-status='idle']):not([data-status='cancelled'])` 链式选择器，通过 `::after` 语义浅底（`z-index: -2`、`opacity: 0.1`）与静态文字色回退（`@supports` 下由 `color-mix()` 增强）避免低版本浏览器触发 CSS 变量 IACVT 退化为透明底。

#### Scenario: 团长运行中展开过程并在结束后自动收起
- **WHEN** 传入携带 `process` 与 `conclusion` 的 `leader` 条目，先设置 `isStreaming: true`，随后切换为 `isStreaming: false`
- **THEN** 流式阶段过程内容直接展开可见；流式结束后过程内容进入默认收起的可折叠面板（`destroyInactivePanel`），下方紧接渲染 `conclusion`

#### Scenario: 派发节点与多段团员汇报兼容旧字段
- **WHEN** 同时渲染新格式（`dispatch` 含 `avatarUrl` 与缺省 `status`、`report` 含 `contents` 数组）与旧格式（仅传 `content` 字符串）的 `OpcTimelineEntry`
- **THEN** 新旧两种数据形态均可正确渲染，不出现空状态崩溃或类型错误

### Requirement: OpcAnswer 时间线页脚与进行中插槽
`OpcAnswerProps` SHALL 新增可选 `timelineFooter?: ReactNode` 与 `processing?: ReactNode`，并保留现有 `footer?: ReactNode` 兼容：
- 当传入 `timelineFooter` 时，在 `<ol className={styles.events}>` 末尾渲染 `<li className={styles.event} data-kind="footer">`，左侧轨道展示 `<InfoCircleOutlined />`，主体渲染 `timelineFooter`。
- 当传入 `processing` 且不存在真值 `error` 时，在时间线与问答/错误区之后渲染并按事件正文列左缩进对齐（`.processingIcon`）；当存在真值 `error` 时，`OpcAnswer` SHALL 抑制 `processing` 插槽渲染。
- 仅传入旧 `footer`（如仅含推荐追问或旧接入方）时，继续在时间线外按原有 `.footer` 缩进展示（该插槽仍由调用方控制，即使同时存在 `error` 也不自动吞掉 `footer`），同时校验非空渲染条件包含 `timelineFooter != null || processing != null`。

#### Scenario: 完成结果入时间线末尾且加载图标对齐正文列
- **WHEN** 向 `OpcAnswer` 传入 `timelineFooter={<ChatCompletedResult ... />}`、`processing={<Spin />}` 与外部 `footer={<SuggestedQuestions ... />}`
- **THEN** `timelineFooter` 作为 `<ol>` 的最后一个 `<li data-kind="footer">` 随时间线纵轴连接展示，`processing` 与 `footer` 在时间线外按正文列对齐展示

#### Scenario: 存在 error 时抑制 processing 但保留调用方传入的 footer
- **WHEN** 向 `OpcAnswer` 同时传入 `error="服务不可用"`、`processing={<Spin />}` 与 `footer="共享页脚"`
- **THEN** 渲染错误通知与「共享页脚」，且不渲染 `processing`

### Requirement: OPC 文档与示例同步
`docs/guide/getting-started.md`、`docs/reference/content.md`、`docs/reference/opc.md`、`docs/sdk/components.md`、`docs/examples/message-content.tsx` 与 `docs/examples/opc-conversation.tsx` SHALL 同步更新，说明新增纯函数（含 `getOpcExpertStatus`、`getOpcExecutionTarget`）、`UserQuestionInput`、`UserQuestionAnswerPreview`、`RandomNumAvatar`、`ToolExecutionCard`、新主题 CSS 变量、OPC 时间线新字段、`OpcExpertPanel` 下拉菜单任务切换器以及专家面板「流式时不套折叠、结束后折叠」的接入模式，并将示例中的 `cancelled` 状态文案同步为 `'已中断'`。

#### Scenario: 文档站点独立构建通过
- **WHEN** 后续完成实现并运行 `pnpm docs:build`（于适配 Node 22 环境）
- **THEN** 文档站构建成功且示例覆盖最新公开 API

### Requirement: OpcAnswer 与 OpcRound 使用 ChatErrorNotice 渲染错误
`OpcAnswerProps.error`（及继承它的 `OpcRoundProps.error`）SHALL 放宽类型为 `ReactNode`（向下兼容 `string`）：
- 当存在真值 `error` 时，`OpcAnswer` SHALL 渲染 `<ChatErrorNotice message={error} />`（取代旧的裸 `<p className={styles.error} role="alert">{error}</p>`），直接左对齐置于 `.answer` 容器内（不附带时间线正文列 `44px` 左缩进）。
- 即使 `timeline` 为空、`contentList` 无问答、`timelineFooter` 与 `footer` 均未提供，只要存在真值 `error`，`OpcAnswer` SHALL 正常渲染 `ChatErrorNotice` 而非返回 `null`。

#### Scenario: 空时间线与带时间线协作轮次的错误展示
- **WHEN** 分别渲染仅有 `error="专家团服务不可用"`（空 `timeline`）的 `OpcAnswer`，以及同时包含 `timeline`、`error="连接异常"` 与 `footer="共享页脚"` 的 `OpcRound`
- **THEN** 两者均渲染包含 `role="alert"`、标题「回答中断」与对应错误文本的 `ChatErrorNotice`，且不渲染额外 `<button>` 元素

### Requirement: OPC 错误通知文档同步
`docs/reference/opc.md` SHALL 更新 `OpcAnswer` 的 `error` 属性类型为 `ReactNode`，说明其通过 `ChatErrorNotice` 左对齐展示及存在 `error` 时抑制 `processing` 插槽的行为。

#### Scenario: OPC 文档与构建同步通过
- **WHEN** 完成实现并运行 `pnpm docs:build`
- **THEN** `docs/reference/opc.md` 与 `OpcAnswer` 最新类型及渲染行为一致，且文档构建成功

### Requirement: OpcExpertPanel 任务切换器与专家选择器对齐 FinPlus 线上实现
`OpcExpertPanel` SHALL 保持既有公开 props 契约不变，并将其专家选择器与任务切换器交互与视觉对齐 `fin-plus` 线上 `OpcExpertSpace` 实现：
- **任务切换器（Dropdown + Button）**：替代原任务 `Select`，渲染带 `aria-haspopup="menu"`、`aria-expanded` 及包含当前两位补零任务编号（`#01`）与截断摘要 `aria-label` 的 `Button` 触发器；挂载菜单到父容器（`getPopupContainer={(trigger) => trigger.parentElement ?? document.body}`），菜单项展示 `#01` 编号徽标、单行截断提示（含完整 `title`）及当前选中项 `CheckOutlined`；点击某项后触发 `onTaskChange(id)` 并关闭菜单。当任务提示为空时回退展示 `'任务详情'`。
- **专家选择器（Select）**：使用无边框模式（`bordered={false}`）、`dropdownMatchSelectWidth={false}` 与 `CheckOutlined` 选中态图标（`menuItemSelectedIcon`），样式与面板头部/任务栏间距通过前缀无关属性选择器对齐 `fin-plus` 线上版本。

#### Scenario: 通过下拉菜单切换 OPC 专家任务并保留完整可访问性属性
- **WHEN** 在 `OpcExpertPanel` 中传入 2 个任务，点击任务触发按钮并选择第二项任务
- **THEN** 触发按钮具备 `aria-haspopup="menu"`、`#01` 编号与正确的 `aria-expanded` 状态切换，打开的菜单显示 `#01`/`#02` 与选中对勾，点击第二项后以对应任务 `id` 调用 `onTaskChange` 并收起菜单

### Requirement: OPC 专家状态映射纯函数 getOpcExpertStatus 与 getOpcExecutionTarget
`chat/ui` SHALL 导出与 `fin-plus` 线上 `presentation.ts` 对齐的纯辅助函数 `getOpcExpertStatus(reply, assignment, isRoundStreaming)` 与 `getOpcExecutionTarget(replyId, assignment?)`：
- 当存在 `reply` 时：若 `reply.status === 'running'` 且 `!isRoundStreaming`，状态收敛为 `'uncompleted'`（`'未完成'`）；`cancelled` 状态标签为 `'已中断'`；其余状态依次对应 `'执行中'`、`'已完成'`、`'执行失败'`、`'未完成'`。
- 当不存在 `reply` 但存在 `assignment.result` 时：`!assignment.result.state || assignment.result.state === 'success'` 映射为 `{ status: 'completed', label: '已完成' }`，否则映射为 `{ status: 'error', label: '执行失败' }`。
- 当既无 `reply` 也无 `assignment.result` 且 `!isRoundStreaming` 时返回 `{ status: 'uncompleted', label: '无结束记录' }`；流式进行中则返回 `undefined`。
- `getOpcExecutionTarget(replyId, assignment?)` 优先返回 `{ kind: 'assignment', id: assignment.id }`，缺失 `assignment` 时回退 `{ kind: 'reply', id: replyId }`。

#### Scenario: OPC 专家状态在不同执行阶段与中断/缺失记录下的映射
- **WHEN** 分别传入「`reply.status === 'cancelled'`」、「`reply.status === 'running'` 且 `isRoundStreaming === false`」、「无 `reply` 且有成功 `assignment.result`」以及「无 `reply`、无 `result` 且 `isRoundStreaming === false`」
- **THEN** `getOpcExpertStatus` 依次返回 `'已中断'`（`cancelled`）、`'未完成'`（`uncompleted`）、`'已完成'`（`completed`）与 `'无结束记录'`（`uncompleted`）

### Requirement: OpcAnswer 与 OpcRound 透传追问回显 sendIcon
`OpcAnswerProps`（及继承它的 `OpcRoundProps`）SHALL 新增可选 `sendIcon?: ReactNode`，并将其透传给内部渲染 `ASK_USER_QUESTION` 条目的 `MessageContentList`。

#### Scenario: OpcAnswer 透传自定义 sendIcon 至追问回显
- **WHEN** 向 `OpcAnswer` 或 `OpcRound` 传入包含已回答文本的 `ASK_USER_QUESTION` 条目及自定义 `sendIcon`
- **THEN** 时间线下方渲染的追问回显卡片中包含该自定义 `sendIcon`
