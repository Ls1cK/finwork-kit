## 1. 实施前基线收口

- [x] 1.1 确认当前工作区中已完成的 `align-finplus-protocol-and-history` 改动独立提交（或确认与本轮 UI 改动分离），保持协议与 UI 变更记录清晰。

## 2. 主题 Token、`UserQuestionInput` 与追问回显对齐

- [x] 2.1 更新 `src/chat/ui/tokens.less`：新增 `@info-bg: var(--finwork-info-bg, rgba(22, 119, 255, 0.1))` 与 `@shadow-input: var(--finwork-shadow-input, 0 4px 16px rgba(0, 0, 0, 0.08))`；确认产物 `dist/chat-ui.css` 不包含 `.ant-*`、`:root`、`#1890ff`、`#a30030` 违禁字面量。
- [x] 2.2 新增 `src/chat/ui/message/UserQuestionInput.tsx` 与对应样式（并入 `message.module.less` 或独立 CSS Module）：实现纯 props 驱动的 `UserQuestionInput` 与 `UserQuestionAnswerPreview`，包含 `1..N` / `~`/`\`` 快捷键与输入焦点豁免、`submittingRef` 防连击锁、失败回滚选中状态、`sendIcon` 插槽、`onError` 回调（默认 Antd `message.error`）、`@info-bg` + `color-mix()` 底色、只读选项 `pointer-events: none` 及前缀无关 Ant Design 选择器。
- [x] 2.3 更新 `src/chat/ui/message/Content.tsx` 与 `src/chat/ui/message/index.ts`：令 `AskUserQuestionContent` 复用 `UserQuestionAnswerPreview`（支持可选 `sendIcon`），并公开导出 `UserQuestionInput`、`UserQuestionAnswerPreview` 及其 Props / Payload 类型。

## 3. `OpcExpertPanel` 与 OPC 状态工具对齐 FinPlus

- [x] 3.1 更新 `src/chat/ui/opc/OpcExpertPanel.tsx` 与 `src/chat/ui/opc/opc.module.less`：将任务栏切换器由 `Select` 替换为对齐 `fin-plus` 线上 `OpcExpertSpace` 的 `Dropdown` + `Button`（`#01` 编号、单行截断标题、`DownOutlined` 旋转箭头、`CheckOutlined` 选中态、`aria-haspopup="menu"`、`aria-expanded`、`getPopupContainer` 父容器挂载），并同步专家 `Select` 无边框样式、`menuItemSelectedIcon` 与 header/taskBar 间距（前缀无关选择器）。
- [x] 3.2 在 `src/chat/ui/opc/` 新增 `presentation.ts` 并在 `src/chat/ui/opc/index.ts` 导出 `getOpcExpertStatus`（含 `cancelled` → `'已中断'`、非流式无回复 → `'无结束记录'`、结合 `assignment.result` 判定）与 `getOpcExecutionTarget`。

## 4. 核心 Chat UI 其余细节对齐

- [x] 4.1 更新 `src/chat/ui/message/MessageContentItem.tsx`：对命中 `getCommandToolName` 的命令工具使用 `getContentKey(item)` 读取 `contentExpandedMap` 与触发 `onContentExpandedChange`，与 `fin-plus` `CommandExecution` 对齐；普通非命令工具、思考块与子智能体保持 `getContentCollapseKey(item)`。
- [x] 4.2 更新 `src/chat/ui/message/RandomNumAvatar.tsx` 与 `src/chat/ui/message/index.ts`：定义并公开导出 `RandomNumAvatarProps` 与 `RandomNumAvatar`。
- [x] 4.3 复核 `TaskCompletedSplit` / `MessageCollapse`（收起态底部间距与标题样式）及 `OutputFilesCollapse` 展示细节，对齐 `fin-plus` 线上差异（若有）。

## 5. 校验、单测与文档示例同步

- [x] 5.1 更新 `scripts/verify-exports.mjs`：补充校验 `UserQuestionInput`、`UserQuestionAnswerPreview`、`RandomNumAvatar`、`getOpcExpertStatus` 与 `getOpcExecutionTarget` 的公开导出与静态渲染检查。
- [x] 5.2 更新 `tests/message-ui.test.mjs`：新增 `UserQuestionInput`（选项/文本提交、快捷键与输入框豁免、防重锁与 reject 回滚）、`UserQuestionAnswerPreview` / `AskUserQuestionContent`（空值隐藏、只读选项与发送图标）、`RandomNumAvatar` 导出、命令工具 `getContentKey` vs 非命令工具 `getContentCollapseKey`、`getOpcExpertStatus`（`'已中断'` / `'无结束记录'`）单测，并同步更新 `OpcExpertPanel` 任务 `Dropdown` 菜单交互断言。
- [x] 5.3 同步更新 `docs/guide/getting-started.md`、`docs/reference/content.md`、`docs/reference/opc.md`、`docs/sdk/components.md`、`docs/examples/message-content.tsx` 与 `docs/examples/opc-conversation.tsx`（含 `UserQuestionInput`、`UserQuestionAnswerPreview`、`RandomNumAvatar`、`OpcExpertPanel` 下拉菜单与 `'已中断'` 文案），并标注 `--finwork-info-bg` / `--finwork-shadow-input` Token。

## 6. 全量验证

- [x] 6.1 运行 `pnpm check`（涵盖 `typecheck`、`check:boundaries`、`test`、`build:lib`、`verify:exports`、`verify:consumer`）与 `pnpm docs:build`，确保全部通过；运行 `openspec validate sync-finplus-chat-ui-and-user-question --strict` 验证通过。
