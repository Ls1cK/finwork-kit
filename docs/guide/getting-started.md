---
title: 快速开始
description: 安装 FinWork Kit、配置样式与主题并跑通第一条对话消息。
---

# 快速开始

当前版本为 **1.0.0-release.0**，处于**内测状态**（API、状态模型与样式细节仍在持续验证与调整中）。下面先用一组固定数据渲染消息，便于在接入接口前验证依赖和样式。只使用纯逻辑 SDK 时，完成安装后直接阅读 [SDK 概览](/sdk/overview)。

## 1. 安装依赖

先在消费项目中确认当前源能看到目标版本。以下以当前版本 `1.0.0-release.0` 为例，实际版本以发布记录和查询结果为准。

```bash
pnpm view @lz19.02/finwork-kit versions
pnpm add -E @lz19.02/finwork-kit@1.0.0-release.0
pnpm list @lz19.02/finwork-kit
```

如果第一条命令没有列出目标版本，先核对项目使用的源、访问权限和发布进度。省略版本号可能装到其他版本。包提供 ESM 和 TypeScript 声明，请使用[公开子路径](/guide/introduction#公开入口)导入。

### Peer Dependencies（UI 必需）

`chat/ui` 将 React、React DOM、Ant Design v4 与图标库声明为 `peerDependencies`，与宿主共享单一实例：

```bash
pnpm add react@18.3.1 react-dom@18.3.1 antd@4.24.8 @ant-design/icons@4.8.3
```

- React 兼容范围：`^18.3.1`；Ant Design 兼容范围：`^4.24.8`；图标库兼容范围：`^4.8.3`。
- Markdown 解析（`markdown-to-jsx`）、代码高亮（`highlight.js`）、YAML（`yaml`）与 `ahooks` 已随 Kit 声明为直接依赖，无需手动安装。
- 两个 core 入口运行时不加载 React、Ant Design 或 CSS。包级别仍声明了上述 peer 依赖，安装时包管理器可能自动补齐或提示版本冲突。

## 2. 入口引入样式

在应用入口文件中，**按顺序**静态导入宿主的 Ant Design 主题样式和 Kit 编译后的样式文件：

```tsx | pure
// 1. 宿主 Ant Design 主题（已有自定义主题 Less/CSS 的项目保留自身入口）
import 'antd/dist/antd.css';
// 2. FinWork Kit 组件与代码高亮样式（必须在组件渲染前生效）
import '@lz19.02/finwork-kit/chat/style.css';
```

> 即使聊天页面通过 `React.lazy()` 按需加载，仍建议在应用根入口静态导入两份样式，避免首次展开折叠面板、箭头与间距出现样式跳动。`chat/style.css` 已完成 CSS Modules 编译，宿主无需额外配置 Less loader 或源码别名。

## 3. 渲染第一条对话

示例会显示用户的问题、可展开的思考过程和一份三项清单。点击思考标题，应能展开和收起内容。这个示例展示的是完整回答，不会发起网络请求。

<code src="../examples/messages.tsx"></code>

### 换成你自己的数据

1. 用 `MessageItem` 标记每条消息的角色。用户问题传给 `UserMessage.content`，同一轮的回答块按显示顺序传给 `MessageContentList.list`。
2. 每个块需要稳定的 `id` 和 `type`。正文使用 `ASSISTANT_MSG`，思考使用 `THINK_MSG`。只有一段 Markdown 时也可以直接用 [AssistantContent](/reference/content#assistantcontent)。
3. 流式更新时，用新数组替换旧数组，保留当前块的 ID，更新它的累计 `content`。把该块的 `msg_content_id || id` 传给 `streamingAssistantContentId`，结束后清空。可在 [SDK 示例](/sdk/overview) 中逐帧查看变化。

## 宿主配置与主题

Kit 中的 Ant Design 组件沿用应用外层的 `ConfigProvider`。Kit 自身的颜色由 CSS 变量控制。可以先在全局样式中设置一项主色，用链接或操作按钮验证是否生效。

```css
:root {
  --finwork-primary-color: #a30030;
}
```

### 方式一：宿主使用 Less 编译主题

如果宿主在构建期通过 Less 覆盖 Ant Design 主色，请在全局样式中将对应 Less 变量映射为 `--finwork-*` CSS 变量：

```less
@primary-color: #a30030;

:root {
  --finwork-primary-color: @primary-color;
  --finwork-primary-hover-color: lighten(@primary-color, 10%);
  --finwork-primary-bg: fade(@primary-color, 6%);
}
```

### 方式二：宿主使用动态主题（`antd.variable.css`）

使用 `antd/dist/antd.variable.css` 配合 `ConfigProvider.config({ theme })` 时，Kit 会自动尝试回退读取 `--ant-primary-color`、`--ant-success-color`、`--ant-warning-color`、`--ant-error-color`、`--ant-info-color`。同时 `--finwork-*` 优先级高于 `--ant-*`，可在 `:root` 或局部容器上显式覆盖并作用于其后代。

> **弹层容器注意点**：`ReferenceAnchor`（`Popover`）、`SubAgentListItem`（`Popover`）与 `OpcExpertPanel`（`Select` / `Dropdown`）会通过 Portal 渲染弹层。若主题变量写在局部容器而非 `:root`，请通过宿主 `ConfigProvider` 的 `getPopupContainer` 将弹层挂载到该容器内，确保颜色与暗黑主题变量正常继承。

### 支持的 CSS 变量

| CSS 变量 | 默认回退 | 用途 |
| --- | --- | --- |
| `--finwork-primary-color` | `--ant-primary-color` / `currentColor` | 主色，未配置时继承当前文字颜色 |
| `--finwork-primary-hover-color` | `--ant-primary-color-hover` / 主色 | 主色悬停态 |
| `--finwork-primary-bg` | `--ant-primary-1` / `#f6f6f6` | 浅色强调背景 |
| `--finwork-text-color`、`--finwork-text-title`、`--finwork-text-body` | `#333`、`#1f1f1f`、`#262626` | 常规文字、标题、正文 |
| `--finwork-text-muted`、`--finwork-text-secondary`、`--finwork-text-tertiary`、`--finwork-text-disabled` | `#595959`、`#666`、`#999`、`#8c8c8c` | 不同层次的辅助文字和禁用态 |
| `--finwork-bg-color`、`--finwork-bg-secondary`、`--finwork-bg-hover` | `#fff`、`#f6f6f6`、`#f1f1f1` | 卡片、次级背景、悬停态 |
| `--finwork-bg-tag`、`--finwork-bg-subtle` | `#f5f5f5`、`#fafafa` | 标签与浅色背景 |
| `--finwork-border-color`、`--finwork-border-light`、`--finwork-border-dark` | `#e8e8e8`、`#f0f0f0`、`#d8d8d8` | 常规、浅色、深色边框 |
| `--finwork-success-color` | `--ant-success-color` / `#6cbf3b` | 成功 |
| `--finwork-warning-color` | `--ant-warning-color` / `#e9ad2b` | 警告、超时、未完成 |
| `--finwork-error-color` | `--ant-error-color` / `#ff4d4f` | 失败 |
| `--finwork-info-color` | `--ant-info-color` / 主色 | 运行中、单选选中态 |
| `--finwork-info-bg` | `rgba(22, 119, 255, 0.1)` | 追问回显背景，支持 `color-mix` 时可随信息色变化 |
| `--finwork-shadow-input` | `0 4px 16px rgba(0, 0, 0, 0.08)` | 追问输入卡片阴影 |
| `--finwork-purple-color` | `#d75cff` | OPC 团长徽章 |
| `--finwork-code-bg-color`、`--finwork-code-text-color`、`--finwork-code-border-color` | `#2d323b`、`#fff`、`#444` | 代码块背景、文字与边框 |

## 接入排查

| 现象 | 排查要点 |
| --- | --- |
| 安装时报找不到包或版本 | 检查当前 npm registry 是否有权访问 `@lz19.02/finwork-kit` 及对应版本号。 |
| 报错 `Module not found` 或无法解析导出 | 只能导入四个公开子路径（`chat/ui`、`chat/style.css`、`chat/core-sse`、`chat/core-detail`），不要深层导入 `src/` 或内部文件。 |
| 组件能渲染但没有样式 / 首次展开跳动 | 确认已在入口静态导入 Antd 样式和 `@lz19.02/finwork-kit/chat/style.css`，且 Antd 样式位于 Kit 样式之前。 |
| 报 `Invalid hook call` 或主题上下文丢失 | 用 `pnpm why react` 和 `pnpm why antd` 排查重复依赖，确认 Kit 和应用共享同一套运行时。 |
| 流式正文只显示最后一段或逐字闪跳 | 组件需要**截至目前的累计完整文本**，而不是单个 `text_delta`；使用 `core-sse` 会自动累积，自定义状态请先拼接后再传入。 |
| OPC 完成区出现两个重复状态图标 | 使用 `OpcAnswer`/`OpcRound` 的 `timelineFooter` 放置 `ChatCompletedResult` 时，应将状态传给 `timelineFooterStatus`，并在 `ChatCompletedResult` 上省略 `status`。 |
| 受控折叠点击无响应 | 检查是否传入了 `expanded` 或 `contentExpandedMap`，受控模式下必须在 `onExpandedChange` / `onContentExpandedChange` 更新状态并回传，直接使用回调返回的 key。 |
| 引用有数字编号但无法弹出或点击 | 需在 `MessageContentList` 或 `StreamingMarkdownRenderer` 上实现 `renderReference(anchor)`，按 `anchor.referenceId` 映射来源数据并返回 `ReferenceAnchor`。 |
