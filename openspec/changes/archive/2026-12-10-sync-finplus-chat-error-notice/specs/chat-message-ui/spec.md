## ADDED Requirements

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
