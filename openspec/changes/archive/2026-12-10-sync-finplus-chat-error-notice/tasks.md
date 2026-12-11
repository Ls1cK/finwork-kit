## 1. 组件与样式实现

- [x] 1.1 更新 `src/chat/ui/message/Message.tsx` 与 `src/chat/ui/message/index.ts`：新增并导出 `ChatErrorNotice` 与 `ChatErrorNoticeProps`（默认 `title="回答中断"`、`icon={<CloseCircleOutlined aria-hidden="true" />}`、空白/空值 `message` 兜底 `'请重试。'`，基于 Ant Design `Alert` 渲染）；在 `AiMessage` 中以 `<ChatErrorNotice message={error} />` 替换 `<Result status="error" ... />` 并移除未使用的 `Result` 导入。
- [x] 1.2 更新 `src/chat/ui/message/message.module.less`：新增 `.chatErrorNotice`（使用 `[class$="-alert"]` / `[class*="-alert "]` 等 `prefixCls` 兼容选择器、静态 hex 回退色 + `@supports (color: color-mix(in srgb, red 50%, white))` 主题混色、RTL 图标边距镜像、换行与长词断行规则）及 `.aiContent > * + .chatErrorNotice { margin-top: 8px; }`。
- [x] 1.3 更新 `src/chat/ui/opc/OpcRound.tsx` 与 `src/chat/ui/opc/opc.module.less`：将 `OpcAnswerProps.error` 类型放宽至 `ReactNode`，使用 `<ChatErrorNotice message={error} />` 替换裸 `<p className={styles.error} role="alert">{error}</p>` 并移除 `.error` 样式规则；在存在真值 `error` 时抑制 `processing` 插槽渲染，同时保留 `footer` 由调用方控制及空时间线时的错误显示。

## 2. 导出校验与单元测试更新

- [x] 2.1 更新 `scripts/verify-exports.mjs`：将 `'ChatErrorNotice'` 加入 `chat/ui` 必选导出列表。
- [x] 2.2 更新 `tests/message-ui.test.mjs`：调整既有 `OpcRound` / `OpcAnswer` 的 `role="alert"` 断言以匹配 `ChatErrorNotice` DOM 结构；补充 `ChatErrorNotice`（默认兜底 `'请重试。'`、自定义 `title`/`icon`/`ReactNode` `message`、`ConfigProvider prefixCls` 隔离）、`AiMessage`（渲染 `ChatErrorNotice` 替代 `Result` 并隐藏尾部运行态）、`OpcAnswer`（空时间线错误渲染、错误态抑制 `processing` 但保留 `footer`）以及编译后 CSS（`color-mix`、`prefixCls` 选择器、`flex-start`、`overflow-wrap: anywhere`）测试用例。

## 3. 文档与示例同步

- [x] 3.1 更新 `docs/reference/messages.md`、`docs/reference/opc.md` 与 `docs/reference/overview.md`：补充 `ChatErrorNotice` 组件说明与 API 表格，更新 `AiMessage` 错误态优先级说明，以及 `OpcAnswer.error` 的 `ReactNode` 类型、左对齐展示与 `processing` 抑制行为（必要时同步 `docs/examples/message-layout.tsx`）。

## 4. 全量验证

- [x] 4.1 运行 `pnpm check`（含 `typecheck`、`check:boundaries`、`test`、`build:lib`、`verify:exports`、`verify:consumer`）并确认全部通过。
- [x] 4.2 运行 `pnpm docs:build` 确认文档站静态构建成功，且 `git status` / `git diff` 仅覆盖目标文件。
