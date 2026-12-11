## Why

`fin-plus`（基线 `eb90d940`）统一了技能产出卡片 `SkillOutputCard` 的视觉规范与文件名展示：不再区分普通任务与技能调试任务，统一采用橙色边框、文件夹图标与去扩展名标题，并补齐了长文件名截断与操作区防挤压样式。同步该演进到 `@lz19.02/finwork-kit` 可保持组件库与宿主最新交互体验一致。

## What Changes

- **BREAKING**：移除 `SkillOutputCardProps.isSkillDebugTask` 属性与仅调试态生效的样式分支，所有 `SkillOutputCard` 默认呈现统一的技能产出卡片外观（全宽、警告语义色边框、默认 32px 警告色 `<FolderFilled />` 图标与 16px 标题字号；显式传入 `icon` 时仍以传入为准）。
- `SkillOutputCard` 在未显式传入 `title` 时，默认按去最后一个文件扩展名后的结果渲染可见标题（与 `fin-plus` `toNoExtFileName` 逻辑一致），同时保留底层 `MessageFileCard` 标题节点 `title={file.fileName}` 供悬停查看完整文件名。
- 修复文件卡片布局挤压与多行标题溢出：为 `.fileCard > .actions` 增加 `flex-shrink: 0` 防止长文件名挤压操作按钮换行，并为 `.skillOutputCard` 的标题区增加最多 2 行截断省略样式；同步去掉未实现的整卡点击指针样式（`cursor: pointer` 仅作用于独立按钮）。
- 同步更新单元测试、可运行示例与参考文档（移除 `isSkillDebugTask` 用法并补充去扩展名与防挤压验证）。

## Non-goals

- 不调整 `OpcRound` 相邻轮次 `.round + .round` 的 `border-top` 与 `padding-top`。
- 不为 `MessageFileCard` / `SkillOutputCard` 新增 `disabled` 属性。
- 不修改 `chat/core-sse`、`chat/core-detail` 或 `fin-plus` 仓库代码。

## Capabilities

### New Capabilities

### Modified Capabilities
- `chat-message-ui`: 统一 `SkillOutputCard` 默认技能卡片样式与去扩展名标题行为（移除 `isSkillDebugTask`），补充 `.fileCard` 操作区防挤压（`flex-shrink: 0`）与技能标题 2 行截断契约，并更新相关示例与文档。

## Impact

- **组件与样式**：`src/chat/ui/message/Files.tsx`、`src/chat/ui/message/message.module.less`
- **破坏性变更提示**：从 `@lz19.02/finwork-kit/chat/ui` 消费 `SkillOutputCard` 且传入 `isSkillDebugTask` 的宿主需移除该属性；依赖 `OutputFilesCollapse` / `SkillOutputCard` 默认显示 `.zip` 等扩展名的断言需更新或通过显式 `title` 覆盖
- **测试与文档**：`tests/message-ui.test.mjs`、`docs/examples/message-files.tsx`、`docs/reference/files.md`、`docs/reference/overview.md`
