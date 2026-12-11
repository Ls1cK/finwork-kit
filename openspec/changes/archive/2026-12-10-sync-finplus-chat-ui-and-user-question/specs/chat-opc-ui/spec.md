## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: OPC 文档与示例同步
`docs/guide/getting-started.md`、`docs/reference/content.md`、`docs/reference/opc.md`、`docs/sdk/components.md`、`docs/examples/message-content.tsx` 与 `docs/examples/opc-conversation.tsx` SHALL 同步更新，说明新增纯函数（含 `getOpcExpertStatus`、`getOpcExecutionTarget`）、`UserQuestionInput`、`UserQuestionAnswerPreview`、`RandomNumAvatar`、`ToolExecutionCard`、新主题 CSS 变量、OPC 时间线新字段、`OpcExpertPanel` 下拉菜单任务切换器以及专家面板「流式时不套折叠、结束后折叠」的接入模式，并将示例中的 `cancelled` 状态文案同步为 `'已中断'`。

#### Scenario: 文档站点独立构建通过
- **WHEN** 后续完成实现并运行 `pnpm docs:build`（于适配 Node 22 环境）
- **THEN** 文档站构建成功且示例覆盖最新公开 API
