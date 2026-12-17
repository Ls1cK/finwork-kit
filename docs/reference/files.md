---
title: 文件展示
description: 展示用户上传附件、AI 产出技能文件与整轮文件打包下载入口。
---

# 文件展示

文件组件负责卡片展示与预览/下载动作入口，接口鉴权、文件预览弹窗、下载流请求与加载态控制由宿主应用通过回调和 `downloading` 属性管理。

<code src="../examples/message-files.tsx"></code>

## 常见组合模式

- **用户上传文件**：将 `MessageFileList` 传入 `UserMessage.files`；列表默认支持横向滚动并在文件名超长时单行截断（悬浮 `title` 显示全名），单独使用 `MessageFileCard` 时允许长文件名多行换行。
- **助手产出文件**：将 `OutputFilesCollapse` 传入 `AiMessage.output`，或在 OPC 对话中放入 `OpcAnswer.timelineFooter`。
- **配合 SDK 历史回放**：`replayTaskRecords` 已按 `fileSource` 自动分出 `uploadFiles`、`outputFiles`、`outputPkgFiles`、`outputSkillPkgFiles`，可直接对接组件：

```tsx | pure
import { MessageFileList, OutputFilesCollapse } from '@lz19.02/finwork-kit/chat/ui';

// 输入附件
<MessageFileList files={round.uploadFiles} onPreview={handlePreview} />

// 输出技能卡片与整轮打包下载
<OutputFilesCollapse
  outputFiles={round.outputFiles}
  skillFiles={round.outputSkillPkgFiles}
  packageFile={round.outputPkgFiles[0]}
  downloading={isDownloading}
  onPreviewAll={() => openFileDrawer(round.chatId)}
  onPreviewSkill={handlePreview}
  onDownload={handleDownload}
/>
```

## 为什么没有显示下载入口

| 传入的数据 | 默认显示 | 要启用的操作 |
| --- | --- | --- |
| `uploadFiles`（`IN-01`、`OUT-06`） | 用户附件列表 | 给 `MessageFileList` 传 `onPreview` |
| `outputFiles`（`OUT-01`） | 普通文件面板，默认最多显示前三项 | `onPreviewFile` 处理单行预览，`onPreviewAll` 处理查看全部，`onDownload` 添加单行下载 |
| `outputPkgFiles`（`OUT-02`） | 单独传 `packageFile` 不会创建面板 | 需要非空 `outputFiles`、`packageFile` 和 `onDownload` 才显示「下载所有文件」 |
| `outputSkillPkgFiles`（`OUT-03`） | 传给 `skillFiles` 后逐张展示技能卡片 | `onPreviewSkill` 和 `onDownload` 作用于当前技能文件 |

组件不会根据 `fileStatus` 自动拦截下载。只有部分文件可下载时，可用 `getFileActions` 为各行提供带 `disabledReason` 的操作，并省略内置的 `onDownload`，避免出现两个下载入口。若保留整包下载但要单独控制行内操作，可用 `renderFile` 自定义行。

## API

以下四个组件均支持 `className?: string` 和 `style?: CSSProperties`。泛型 `T extends MessageFile` 会把宿主文件的额外字段（如 `fileUrl`、`fileSource`、`size`）原样带入 `onPreview` / `onDownload` / `renderFile` / `renderSkill` 回调。

### MessageFile

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| fileName | `string` | 是 | 文件名 |
| fileId | `string` | 否 | 唯一文件标识，默认用于列表 React key 生成 |
| filePath | `string` | 否 | 文件路径；`OutputFilesCollapse` 展示时会自动剥离开头的 `/workspace` 前缀 |
| createTime | `string` | 否 | 创建时间；`OutputFilesCollapse` 默认格式化为 `MM月DD日 HH:mm`，无法解析时原样展示 |
| fileStatus | `'WAITING' \| 'FINISH' \| 'FAIL'` | 否 | 文件生成状态 |

### MessageFileCard

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| file | `T` | 必填 | 文件对象 |
| title | `ReactNode` | `file.fileName` | 自定义显示标题 |
| error | `ReactNode` | — | 标题下方展示的操作失败提示文案（`role="status"`） |
| icon | `ReactNode` | `<FileOutlined />` | 自定义左侧文件图标 |
| actions | `ReactNode` | — | 在内置预览/下载按钮之后追加的自定义操作 |
| onPreview | `(file: T) => void` | — | **提供后才显示**「预览文件」按钮 |
| onDownload | `(file: T) => void` | — | **提供后才显示**「下载文件」按钮 |
| downloading | `boolean` | `false` | 控制下载按钮 loading 旋转状态 |

### MessageFileList

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| files | `readonly T[]` | 必填 | 文件列表；为空数组时自动隐藏整段区域 |
| label | `string` | `'上传文件'` | `<section>` 容器的 `aria-label` |
| getFileKey | `(file: T) => string` | `file.fileId ?? file.fileName` | 生成列表项 key；若可能出现同名但无 ID 的文件，请自定义返回唯一键 |
| renderFile | `(file: T, index: number) => ReactNode` | — | 替换默认 `MessageFileCard` |
| onPreview | `(file: T) => void` | — | 传给默认 `MessageFileCard` 的预览回调 |

### SkillOutputCard

继承 `MessageFileCard` 全部属性，用于统一展示技能压缩包或技能构建目录产物：

- 默认应用警告语义色边框与 `32px` `<FolderFilled />` 图标（显式传入 `icon` 时以传入为准）。
- 未显式传入 `title` 时默认去除最后一个文件扩展名展示（如 `纪要生成技能.zip` 显示为 `纪要生成技能`，标题容器 `title` 属性仍保留完整文件名），长标题允许断行并在超过 2 行时省略。
- 右侧操作区固定不压缩（`flex-shrink: 0`），长文件名不会挤压预览或下载按钮。

### OutputFilesCollapse

用于集中展示技能文件卡片与“本轮对话所有文件”可折叠文件列表面板；当 `outputFiles` 与 `skillFiles` **同时为空**时自动返回 `null`。

- 默认展开面板并展示前 `defaultVisibleCount`（默认 `3`）条文件；超出时底部显示「再显示 N 个文件 / 收起文件」切换按钮。
- 单行展示文件图标、文件名、剥离 `/workspace` 前缀后的相对路径、创建时间，以及右侧「更多操作（`...`）」下拉菜单（在祖先容器滚动时自动收起浮层）。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| outputFiles | `readonly T[]` | 必填 | 产出文件列表（> 0 时展示可折叠面板） |
| skillFiles | `readonly T[]` | `[]` | 技能产出文件列表，逐张渲染为 `SkillOutputCard` |
| packageFile | `T` | — | 整轮打包文件对象；仅在**同时提供 `packageFile` 与 `onDownload`** 时显示面板头部“下载所有文件”按钮 |
| downloading | `boolean` | `false` | 技能卡片和整包下载按钮显示加载状态，单行下载菜单禁用 |
| title | `ReactNode` | `'本轮对话所有文件'` | 面板头部标题 |
| expanded | `boolean` | — | 面板受控展开状态 |
| defaultExpanded | `boolean` | `true` | 面板非受控初始展开状态 |
| onExpandedChange | `(expanded: boolean) => void` | — | 面板展开/收起状态变更回调 |
| defaultVisibleCount | `number` | `3` | 折叠超出条目前默认展示的文件数量 |
| getFileKey | `(file: T) => string` | `file.fileId ?? file.fileName` | 技能卡片与文件行唯一 key |
| renderSkill | `(file: T, index: number) => ReactNode` | — | 自定义替换单个技能文件渲染 |
| renderFile | `(file: T, index: number) => ReactNode` | — | 自定义替换单个产出文件行渲染 |
| renderFileIcon | `(file: T) => ReactNode` | `<FileOutlined />` | 自定义单行文件图标 |
| formatFileTime | `(createTime: string \| undefined, file: T) => ReactNode` | 内置 `MM月DD日 HH:mm` | 自定义单行时间格式化 |
| getFileActions | `(file: T) => readonly OutputFileAction<T>[] \| undefined` | — | 追加单行「更多操作」下拉菜单项（含 `key`、`label`、`disabled`、`disabledReason`、`onClick(file)`；提供 `disabledReason` 时自动禁用并悬浮提示原因） |
| onPreviewAll | `() => void` | — | 点击面板头部“查看所有文件”回调 |
| onPreviewFile | `(file: T) => void` | — | 点击或键盘激活单个文件行时的预览回调 |
| onPreviewSkill | `(file: T) => void` | — | 透传给默认技能卡片的预览回调 |
| onDownload | `(file: T) => void` | — | 技能卡片、单行菜单「下载」及头部打包文件的统一下载回调（回调入参为具体被点击的 `file` 或 `packageFile`） |
| children | `ReactNode` | — | 置于输出文件区末尾的补充内容 |
