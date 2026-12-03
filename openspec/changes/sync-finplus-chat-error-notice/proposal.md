## Why

`fin-plus`（基线 `910525f1`）新增了 `ChatErrorNotice` 错误提示组件并统一了普通对话与 OPC 专家协作的回答中断渲染，取代了原本各自独立的 Ant Design `Result` 和裸 `<p role="alert">` 实现。将该视觉与交互契约同步至 `@lz19.02/finwork-kit`，可消除普通消息与 OPC 轮次的错误态割裂并保持与宿主最新体验一致。

## What Changes

- **新增公共组件 `ChatErrorNotice`**：从 `@lz19.02/finwork-kit/chat/ui` 导出 `ChatErrorNotice` 与 `ChatErrorNoticeProps`，基于 Ant Design `Alert`（`type="error"`、`showIcon`）渲染统一「回答中断」错误通知条，默认图标为 `<CloseCircleOutlined aria-hidden="true" />`，文本类 `message` 在仅空白或空值时兜底为 `'请重试。'`。
- **升级 `AiMessage` 错误态渲染**：将 `AiMessage` 内的 `<Result status="error" title="任务发生错误" subTitle={error} />` 替换为 `<ChatErrorNotice message={error} />`，保持既有错误态优先隐藏 `processingIndicator`、`footer` 与 `suggestions`、同时保留正文与产出区的行为。
- **升级 `OpcAnswer` / `OpcRound` 错误态与进行中插槽行为**：将 `OpcAnswerProps.error` 放宽为 `ReactNode`（向下兼容 `string`）；用 `<ChatErrorNotice message={error} />` 替换裸 `<p className={styles.error} role="alert">{error}</p>` 并左对齐直接挂载于 `.answer` 内（不附加 44px 时间线缩进）；当存在 `error` 时自动抑制 `processing` 插槽，而 `footer` 继续由调用方控制。
- **补充兼容 CSS 与导出/单测/文档**：为 `.chatErrorNotice` 增加基于静态 hex 回退 + `@supports (color: color-mix(...))`、RTL 镜像与 `prefixCls` 属性选择器的 scoped 样式，同步更新 `scripts/verify-exports.mjs`、`tests/message-ui.test.mjs` 与相关文档。

## Non-goals

- 不同步 `fin-plus` commit `2a4bc87c` 的 `WORKER_OPEN_BROWSER` / `WORKER_CLOSE_BROWSER`（已在 `fin-plus` 工作区撤回）。
- 不修改 `chat/core-sse` 或 `chat/core-detail`（包括 `fin-plus` 工作区未提交的 OPC 历史回放不挂 `chatError` 逻辑）。
- 不同步 `fin-plus` 传输层 `useAgentChat.ts` 的 `isCurrentRound()` 或 SSE 错误拦截逻辑（传输控制归属宿主）。
- 不修改 `fin-plus` 仓库文件。

## Capabilities

### New Capabilities

### Modified Capabilities
- `chat-message-ui`: 新增公共原语 `ChatErrorNotice` 契约，将 `AiMessage` 错误渲染由 `Result` 迁移至 `ChatErrorNotice`，并补充兼容 `prefixCls` 与主题变量的 `.chatErrorNotice` 样式及文档导出要求。
- `chat-opc-ui`: 将 `OpcAnswerProps.error` 放宽至 `ReactNode` 并采用 `ChatErrorNotice` 左对齐渲染，补充存在 `error` 时抑制 `processing` 插槽（`footer` 仍由调用方控制）的交互契约，并更新 OPC 参考文档。

## Impact

- **组件与样式**：`src/chat/ui/message/Message.tsx`、`src/chat/ui/message/index.ts`、`src/chat/ui/message/message.module.less`、`src/chat/ui/opc/OpcRound.tsx`、`src/chat/ui/opc/opc.module.less`
- **兼容性提示**：`AiMessage`（旧 `ant-result-error`）与 `OpcAnswer`（旧 `<p role="alert">{error}</p>`）的内部 DOM 结构调整为 Ant Design `Alert`（`role="alert"` 位于外层，包含默认标题「回答中断」与错误描述）；依赖旧版 DOM 文本紧邻 `role="alert">` 的选择器或快照需按新结构调整
- **测试、校验与文档**：`scripts/verify-exports.mjs`、`tests/message-ui.test.mjs`、`docs/reference/messages.md`、`docs/reference/opc.md`、`docs/reference/overview.md`
