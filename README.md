# @lz19.02/finwork-kit

当前包版本为 **1.0.0-release.1**（当前处于**内测状态**，API、状态模型与样式细节仍在持续验证与调整中）。

`@lz19.02/finwork-kit` 是一个面向 React 18 应用的对话 UI 组件与流式状态归并工具库，提供 props 驱动的消息渲染组件，以及零 DOM 依赖的 SSE 帧解码、单轮状态归并与历史记录回放纯函数。

## 安装与依赖

```bash
pnpm add @lz19.02/finwork-kit
# 或
npm install @lz19.02/finwork-kit
```

### 运行时要求

- **模块与类型**：仅提供 ESM 产物与 TypeScript 声明（UI 推荐配合 Vite / Bundler 类型解析使用）。
- **Peer Dependencies（使用 UI 时必需）**：与宿主应用共享单一运行时实例：
  - `react`：`^18.3.1`
  - `react-dom`：`^18.3.1`
  - `antd`：`^4.24.8`
  - `@ant-design/icons`：`^4.8.3`
- **内置运行时依赖**：`ahooks`、`markdown-to-jsx`、`highlight.js`、`highlightjs-vue`、`yaml` 由本包自动安装，无需宿主额外声明。
- **纯逻辑入口隔离**：`chat/core-sse` 与 `chat/core-detail` 不引入 React、DOM 或 CSS，可在浏览器或 Node ESM 环境中独立运行。

## 公开入口

请仅通过以下 4 个公开子路径导入，不要引用包内私有深路径：

| 公开入口 | 环境 | 说明 |
| --- | --- | --- |
| `@lz19.02/finwork-kit/chat/ui` | 浏览器 / SSR（React 18 + Antd v4） | 对话消息布局、内容分发、Markdown/代码高亮、文件、操作栏及多智能体协作（OPC）UI 组件与类型 |
| `@lz19.02/finwork-kit/chat/style.css` | 浏览器 / 构建器 | 编译后的作用域组件样式与代码高亮样式（使用 UI 时显式导入） |
| `@lz19.02/finwork-kit/chat/core-sse` | 浏览器 / Node ESM | `createRound`、`decodeFrame`、`reduceRound`、`reduceStreamBatch` 及状态/辅助类型 |
| `@lz19.02/finwork-kit/chat/core-detail` | 浏览器 / Node ESM | `parseDetailFrames`、`replayTaskRecords` 等历史帧解析与轮次状态恢复函数 |

## 快速开始

### 1. 引入样式（仅使用 UI 时）

在应用入口按顺序静态引入宿主的 Ant Design 样式与本库编译后的 CSS（无需在宿主配置 Less loader）：

```ts
import 'antd/dist/antd.css';
import '@lz19.02/finwork-kit/chat/style.css';
```

### 2. 渲染消息组件

```tsx
import {
  AiMessage,
  MessageContentList,
  MessageItem,
  UserMessage,
  type MessageContent,
} from '@lz19.02/finwork-kit/chat/ui';

const list: MessageContent[] = [
  { id: 'think', type: 'THINK_MSG', content: '分析输入并整理执行步骤。' },
  { id: 'answer', type: 'ASSISTANT_MSG', content: '**处理完成**\n\n- 步骤一\n- 步骤二' },
];

export function ChatExample() {
  return (
    <>
      <MessageItem role="user">
        <UserMessage content="请整理当前任务的执行步骤。" />
      </MessageItem>
      <MessageItem role="assistant">
        <AiMessage>
          <MessageContentList list={list} />
        </AiMessage>
      </MessageItem>
    </>
  );
}
```

### 3. 使用 Core SDK 归并实时帧与历史记录

```ts
import { createRound, decodeFrame, reduceRound } from '@lz19.02/finwork-kit/chat/core-sse';
import { replayTaskRecords } from '@lz19.02/finwork-kit/chat/core-detail';

// 实时流：解码并归并单轮状态
let round = createRound({ roundKey: 'round-1', kind: 'ordinary' });
const decoded = decodeFrame({ type: 'ASSISTANT_MSG', content: 'Hello' });
if (decoded.ok) {
  round = reduceRound(round, [decoded.event]).state;
}

// 历史回放：从记录数组恢复每轮状态
const replayed = replayTaskRecords([
  {
    chatId: 'round-1',
    question: 'Hello',
    answer: '<data>{"type":"ASSISTANT_MSG","content":"Hello"}</data>',
  },
]);
```

## 主题与样式集成

- Ant Design 组件沿用宿主外层的 `ConfigProvider` 配置。
- 组件自有颜色读取 `--finwork-*` CSS 变量，主色优先级为 `--finwork-primary-color` -> `--ant-primary-color` -> `currentColor`。
- 若宿主在构建期使用 Less 静态主题，请将主色变量映射为 `:root` 下的 `--finwork-primary-color` 等 CSS 变量。
- 引用气泡、子智能体弹层与面板下拉等组件通过 Portal 渲染；若 CSS 变量定义在局部容器而非 `:root`，请通过宿主 `ConfigProvider` 的 `getPopupContainer` 将弹层挂载到该容器内部。

## 职责边界

| 能力领域 | Kit 负责 | 宿主应用负责 |
| --- | --- | --- |
| 网络与传输 | — | SSE 连接管理、重连、鉴权、超时取消与接口请求 |
| 状态归并 | 帧解码、流式追加与快照合并、标准/OPC 轮次状态模型 | 持有状态快照、按任务/轮次调度更新、状态持久化 |
| 界面与交互 | props 驱动的消息/内容渲染与局部作用域样式 | 交互弹窗、表单提交、文件预览/下载逻辑、自定义内容块扩展 |
