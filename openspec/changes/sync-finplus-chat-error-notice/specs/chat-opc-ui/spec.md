## MODIFIED Requirements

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

## ADDED Requirements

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
