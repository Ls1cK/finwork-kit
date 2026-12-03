## ADDED Requirements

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
