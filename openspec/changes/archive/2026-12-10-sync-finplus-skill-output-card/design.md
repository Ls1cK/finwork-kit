## Context

当前 `finwork-kit` 的 [Files.tsx](file:///Users/lq/frontend/work/cmbchina/finwork-kit/src/chat/ui/message/Files.tsx) 中 `SkillOutputCard` 通过可选属性 `isSkillDebugTask` 决定是否启用 `.skillDebugOutputCard`（橙色边框 + 32px `FolderFilled`），且默认直接显示包含扩展名的 `file.fileName`。而在 `fin-plus` 基线 `eb90d940` 中，业务已收敛为统一技能卡片样式 `.skillOutputCard`，并在标题中去除文件扩展名（`toNoExtFileName`）、为卡片动作区补充 `flex-shrink: 0` 与 2 行截断样式。详细动机与范围见 `proposal.md`。

## Goals / Non-Goals

**Goals:**
- 将 `SkillOutputCard` 与 `message.module.less` 收敛为与 `fin-plus` `eb90d940` 一致的统一技能产出卡设计。
- 在纯 UI 层实现零外部依赖的去扩展名展示，保留完整 `file.fileName` 用于悬停 `title` 与回调参数。
- 维持 `scripts/verify-exports.mjs` 对 `dist/chat-ui.css` 的选择器与颜色变量约束（全部使用 `@warning`、`@border` 等既有 Less token，不引入硬编码颜色）。

**Non-Goals:**
- 不改动 `OpcRound` 多轮间隔与分割线（`.round + .round`）。
- 不为 `MessageFileCard` / `SkillOutputCard` 新增 `disabled` 属性。
- 不调整 `chat/core-sse` 与 `chat/core-detail`。

## Decisions

### 1. 直接移除 `isSkillDebugTask` 与 `.skillDebugOutputCard`
- **选择**：在 `Files.tsx` 删除 `isSkillDebugTask` 属性与相关类型判断，并将 `message.module.less` 中的 `.skillDebugOutputCard` 重命名/升级为 `.skillOutputCard`（由 `SkillOutputCard` 默认挂载）。`OutputFilesCollapse` 内部渲染 `SkillOutputCard` 自动继承统一外观。
- **替代方案**：保留 `isSkillDebugTask` 作为无操作 deprecated 属性。未采用原因：用户确认直接以 `fin-plus` 最新设计为准，避免在公开 API 中残留无实质行为的僵尸 prop。

### 2. 在 `Files.tsx` 内联轻量 `toNoExtFileName` 工具函数
- **选择**：在 `src/chat/ui/message/Files.tsx` 内定义不导出的纯函数 `toNoExtFileName(fileName?: string)`（`lastIndexOf('.')` 仅在 `index > 0 && index < length - 1` 时截取前段），于 `SkillOutputCard` 中以 `title ?? toNoExtFileName(file.fileName)` 传入底层 `MessageFileCard`。
- **替代方案**：在 `chat/ui` 新增全局导出函数，或在 `MessageFileCard` 中直接去掉扩展名。未采用原因：普通文件卡片（附件/下载列表）需要保留扩展名以便用户识别文件类型；仅技能卡片去除扩展名且只需在内部复用 4 行纯函数即可，无需扩大公开导出面。
- **边界兼容性**：底层 `MessageFileCard` 继续设置 `<span className={styles.fileTitle} title={file.fileName}>`，保证即使可见标题省略了扩展名和第 3 行内容，悬停与 `onPreview`/`onDownload` 回调仍拿到完整 `file` 对象与完整文件名。

### 3. `.fileCard > .actions` 统一设置 `flex-shrink: 0` 与 `.skillOutputCard` 两行截断
- **选择**：
  - 将原先仅写在 `.fileList > .fileCard .actions` 内的 `flex-shrink: 0` 提升至所有 `.fileCard > .actions`（同时保留 `.fileList > .fileCard .actions { flex-wrap: nowrap }` 仅针对横向滚动卡片）；
  - `.skillOutputCard` 应用 `width: 100%; border-color: @warning;`、`cursor: default;`（沿用 `.fileCard` 悬停边框规则或仅保留通用反馈，无整卡手型指针）、`.fileIcon { color: @warning; font-size: 32px; }` 及 `.fileTitle` 两行 `-webkit-line-clamp: 2` 省略规则。
- **替代方案**：单独新建独立的技能卡片 DOM 结构而不复用 `MessageFileCard`。未采用原因：复用 `MessageFileCard` 可以共享 `MessageActions` 按钮与无障碍标签契约，减少重复代码并保持 class 钩子兼容。

## Risks / Trade-offs

- **旧消费方类型与测试断言兼容** → 移除 `isSkillDebugTask` 后，显式传入该 prop 的 TS 调用方会收到编译报错，且此前断言 `OutputFilesCollapse` 渲染出 `skill.zip` 文本的测试需要调整为断言 `skill` 与 `title="skill.zip"`；在 `proposal.md` 与文档中明确标注升级方式（若需保留扩展名可通过 `title` 或 `renderSkill` 覆写）。
- **多行 `-webkit-line-clamp: 2` 的 CSS 兼容性** → 现代 Chromium/Safari/Firefox 均支持 `-webkit-box` + `-webkit-line-clamp: 2`，同时 `.fileTitle` 上已有 `min-width: 0; overflow-wrap: anywhere;` 与 `word-break: break-all` 兜底，不会破坏横向布局；需运行 `pnpm verify:exports` 确保打包 CSS 仍满足禁用选择器/色值正则校验。
