## 1. 组件与样式更新

- [x] 1.1 更新 `src/chat/ui/message/Files.tsx`：移除 `SkillOutputCardProps.isSkillDebugTask` 与条件图标分支，新增内部纯函数 `toNoExtFileName`，使 `SkillOutputCard` 默认挂载 `styles.skillOutputCard`、默认图标 `<FolderFilled />`（显式 `icon` 仍优先）以及默认标题 `title ?? toNoExtFileName(file.fileName)`。
- [x] 1.2 更新 `src/chat/ui/message/message.module.less`：将 `.fileCard > .actions` 默认设为 `flex-shrink: 0`（并移除 `.fileList > .fileCard .actions` 中重复的 `flex-shrink: 0`），将 `.skillDebugOutputCard` 升级为 `.skillOutputCard`（含 `width: 100%`、`border-color: @warning`、`@warning` 32px `.fileIcon`、`16px` `.fileTitle` 与两行截断省略规则，且不设置整卡手型指针）。

## 2. 单元测试更新

- [x] 2.1 更新 `tests/message-ui.test.mjs`：更新 `OutputFilesCollapse` 断言（验证默认呈现 `skill` 去扩展名标题与完整 `title="skill.zip"` 属性），补充 `SkillOutputCard` 默认 `<FolderFilled />` 图标、`.env` / `README` / `archive.` / `a.b.zip` / 显式 `title` / 自定义 `icon` 边界断言，以及编译后 CSS 包含 `flex-shrink: 0` 与 `-webkit-line-clamp: 2` 的校验。

## 3. 文档与示例同步

- [x] 3.1 更新 `docs/examples/message-files.tsx`：移除 `<SkillOutputCard>` 上的 `isSkillDebugTask` 属性并展示统一技能卡片与默认去扩展名效果。
- [x] 3.2 更新 `docs/reference/files.md` 与 `docs/reference/overview.md`：移除 `isSkillDebugTask` API 描述，补充 `SkillOutputCard` 统一技能卡片样式、默认去扩展名行为（及显式 `title` 覆盖说明）与长标题截断规则。

## 4. 全量验证

- [x] 4.1 运行 `pnpm check`（含 `typecheck`、`check:boundaries`、`test`、`build:lib`、`verify:exports`、`verify:consumer`）并确认全部通过。
- [x] 4.2 运行 `pnpm docs:build` 确认文档站静态构建成功，且 `git diff` 仅覆盖目标文件。
