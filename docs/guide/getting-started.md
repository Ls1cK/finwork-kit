---
title: 快速开始
description: 安装 FinWork Kit、配置样式与主题并跑通第一条对话消息。
---

# 快速开始

本页介绍如何在项目中安装 `@lz19.02/finwork-kit`、正确引入样式与主题变量，并渲染第一条对话消息。如果只需要纯逻辑归并与历史回放，可直接查看 [SDK 概览](/sdk/overview)。

## 1. 安装依赖

请确认项目的 npm 源可访问目标版本，再安装库包及共享的运行时依赖。

```bash
pnpm add @lz19.02/finwork-kit
```

### Peer Dependencies（UI 必需）

`chat/ui` 将 React、React DOM、Ant Design v4 与图标库声明为 `peerDependencies`，与宿主共享单一实例：

```bash
pnpm add react@18.3.1 react-dom@18.3.1 antd@4.24.8 @ant-design/icons@4.8.3
```

- React 兼容范围：`^18.3.1`；Ant Design 兼容范围：`^4.24.8`；图标库兼容范围：`^4.8.3`。
- Markdown 解析（`markdown-to-jsx`）、代码高亮（`highlight.js`）、YAML（`yaml`）与 `ahooks` 已随 Kit 声明为直接依赖，无需手动安装。
- 若仅使用 `chat/core-sse` 和 `chat/core-detail`（如 Node 脚本或单测），**无需安装任何 UI peerDependencies**。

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

下面示例组合了 `MessageItem`、`UserMessage`、`AiMessage` 与 `MessageContentList`，展示用户输入、思考过程和流式 Markdown 回答。接入真实数据时，请确保每条内容的 `id`（及流式时的 `msg_content_id`）在更新前后保持稳定。

<code src="../examples/messages.tsx"></code>

## 宿主配置与主题

Kit 组件沿用宿主外层 `ConfigProvider` 的语言（`locale`）、文字方向（`direction`）、组件尺寸（`componentSize`）、类名前缀（`prefixCls`）及弹层容器（`getPopupContainer`）。Kit 对 Ant Design 内部 DOM 的样式覆盖均使用前缀通配，自定义 `prefixCls` 时依然生效。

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
| `--finwork-primary-color` | `--ant-primary-color` / `#a30030` | 品牌主色、图标强调色、链接悬停与边框高亮 |
| `--finwork-primary-hover-color` | `--ant-primary-color-hover` / `#bf1545` | 主色悬停态 |
| `--finwork-primary-bg` | `--ant-primary-color-deprecated-bg` / `#fafafa` | 提问卡片等浅色强调背景 |
| `--finwork-text-color` | `#222222` | 正文、标题与代码块内默认文字 |
| `--finwork-text-secondary` | `#666666` | 次级文案、角色标签与派发提示 |
| `--finwork-text-tertiary` | `#999999` | 耗时、token 用量等元信息 |
| `--finwork-text-title` | `#000000` | 思考扫光高亮文字色 |
| `--finwork-text-disabled` | `#bbbbbb` | 弱化灰阶与分隔线文字 |
| `--finwork-bg-color` | `#ffffff` | 卡片与默认表面背景 |
| `--finwork-bg-secondary` | `#fafafa` | 用户气泡、思考块、工具展开区、表格表头等次级背景 |
| `--finwork-bg-hover` | `#f5f5f5` | 按钮/卡片/折叠项悬停背景 |
| `--finwork-border-color` | `#e8e8e8` | 边框与分割线 |
| `--finwork-success-color` | `--ant-success-color` / `#52c41a` | 成功状态图标与语义色 |
| `--finwork-warning-color` | `--ant-warning-color` / `#faad14` | 警告、超时、未完成与技能调试边框 |
| `--finwork-error-color` | `--ant-error-color` / `#ff4d4f` | 错误状态与失败高亮 |
| `--finwork-info-color` | `--ant-info-color` / `#1890ff` | 运行中、压缩中与单选选中态 |
| `--finwork-info-bg` | `rgba(22, 119, 255, 0.1)` | 对话内追问回答回显底色（现代浏览器回退至 `color-mix()`） |
| `--finwork-shadow-input` | `0 4px 16px rgba(0, 0, 0, 0.08)` | `UserQuestionInput` 交互追问卡片阴影 |
| `--finwork-purple-color` | `#d75cff` | OPC 团长角色徽章语义色 |
| `--finwork-code-bg-color` | `#1e1e1e` | 代码块深色背景 |
| `--finwork-code-text-color` | `#d4d4d4` | 代码块默认文字色 |
| `--finwork-code-border-color` | `#333333` | 代码块分隔边框（语法高亮内置作用域 VS2015 主题） |

### 本地联调与双实例防重

使用 `pnpm link` 或本地路径调试包时，若宿主构建工具分别解析了宿主与 Kit 目录下的 `react`/`antd`，会触发 Hook 异常或 Context 丢失。请在宿主 Vite 配置中显式去重：

```ts
// vite.config.ts
export default {
  resolve: {
    dedupe: ['react', 'react-dom', 'antd', '@ant-design/icons'],
  },
};
```

## 与 SDK 串联的数据流

真实应用中，实时流（SSE）与历史详情接口共用同一套 UI 组件：

1. **实时流**：收到消息后用 `decodeFrame` 解析 JSON，交给 `reduceRound` 或 `reduceStreamBatch` 推进 `RoundState`；将 `state.contentList` 与 `state.activeContentId` 传给 `MessageContentList`（OPC 轮次通过 `groupOpcTimeline(state)` 转换后传给 `OpcAnswer`）。
2. **自定义正文（可选）**：`AssistantContent` 缺省调用 `StreamingMarkdownRenderer`；需要完全接管回答正文样式或拦截渲染时，向 `AssistantContent` / `MessageContentList` 传入 `renderContent(content, isStreaming)` 即可。
3. **历史回放**：将历史记录数组传给 `replayTaskRecords(records)`，得到与实时流同构的 `rounds[].state`、分好类的文件列表（`uploadFiles`、`outputFiles`、`outputPkgFiles`、`outputSkillPkgFiles`）和追问答案回显。

完整代码模板见 [SDK 概览](/sdk/overview) 与 [对接组件](/sdk/components)。

## 接入排查

| 现象 | 排查要点 |
| --- | --- |
| 安装时报找不到包或版本 | 检查当前 npm registry 是否有权访问 `@lz19.02/finwork-kit` 及对应版本号；使用本地产物安装包时，请传实际的 `.tgz` 文件路径给 `pnpm add`。 |
| 报错 `Module not found` 或无法解析导出 | 只能导入四个公开子路径（`chat/ui`、`chat/style.css`、`chat/core-sse`、`chat/core-detail`），不要深层导入 `src/` 或内部文件。 |
| 组件能渲染但没有样式 / 首次展开跳动 | 确认已在入口静态导入 Antd 样式和 `@lz19.02/finwork-kit/chat/style.css`，且 Antd 样式位于 Kit 样式之前。 |
| 联调时报 `Invalid hook call` 或折叠样式不生效 | 使用 `file:`/`link:` 时在打包器中将 `react`、`react-dom`、`antd`、`@ant-design/icons` 加入 `dedupe` / `resolve.alias`。 |
| 流式正文只显示最后一段或逐字闪跳 | 组件需要**截至目前的累计完整文本**，而不是单个 `text_delta`；使用 `core-sse` 会自动累积，自定义状态请先拼接后再传入。 |
| OPC 完成区出现两个重复状态图标 | 使用 `OpcAnswer`/`OpcRound` 的 `timelineFooter` 放置 `ChatCompletedResult` 时，应将状态传给 `timelineFooterStatus`，并在 `ChatCompletedResult` 上省略 `status`。 |
| 受控折叠点击无响应 | 检查是否传入了 `expanded` 或 `contentExpandedMap`，受控模式下必须在 `onExpandedChange` / `onContentExpandedChange` 更新状态并回传（工具参数与输出会追加 `_input`/`_output` 后缀）。 |
| 引用有数字编号但无法弹出或点击 | 需在 `MessageContentList` 或 `StreamingMarkdownRenderer` 上实现 `renderReference(anchor)`，按 `anchor.referenceId` 映射来源数据并返回 `ReferenceAnchor`。 |
