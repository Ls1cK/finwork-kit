---
title: 介绍
description: FinWork Kit 的定位、公开入口、职责边界与接入路径。
---

# 介绍

`@lz19.02/finwork-kit` 是一个面向智能体对话场景的 TypeScript 组件与纯逻辑工具库。它将**事件归并/历史回放**与 **React 展示原语**解耦，使同一套协议状态既可以驱动前端交互，也可以在 Node ESM 中独立执行测试或离线回放。

## 核心设计原则

- **核心层纯逻辑隔离**：`chat/core-sse` 与 `chat/core-detail` 不依赖 React、DOM、CSS 或浏览器全局对象，以不可变快照推进状态，适合前端状态管理与 Node 环境运行。
- **UI 层纯粹由 props 驱动**：`chat/ui` 仅通过 props、回调与渲染插槽接收数据，不内置接口请求、存储、路由或业务弹窗。
- **样式局部作用域与主题继承**：`chat/style.css` 采用编译后的局部作用域 CSS，沿用宿主外层 `ConfigProvider` 与 `--finwork-*` CSS 变量，不包含全局 CSS reset。

## 公开入口

包内共提供四个公开子路径入口，请始终通过公开子路径导入，避免引用包内私有文件路径。

| 公开入口 | 运行环境 | 主要内容 | 是否需要 CSS | 适用场景 |
| --- | --- | --- | --- | --- |
| `@lz19.02/finwork-kit/chat/ui` | 浏览器 / SSR（React 18 + Antd v4） | 消息容器、内容分发、子智能体、OPC 时间线、文件、操作、Markdown 与引用组件及辅助函数 | 是 | 渲染对话 UI |
| `@lz19.02/finwork-kit/chat/style.css` | 浏览器 / Vite / Webpack | 编译后的作用域组件样式与 VS2015 代码高亮主题 | — | 应用入口静态引入 |
| `@lz19.02/finwork-kit/chat/core-sse` | 浏览器 / Node ESM | `createRound`、`decodeFrame`、`reduceRound`、`reduceStreamBatch`、`groupOpcTimeline`、`isOpcBlockStreaming`、`resolveOpcExecution`、`getCommandToolName` | 否 | 实时 SSE 流事件解码与归并 |
| `@lz19.02/finwork-kit/chat/core-detail` | 浏览器 / Node ESM | `parseDetailFrames`、`replayTaskRecords` | 否 | 解析历史 `<data>` 帧并恢复轮次状态 |

## 职责边界

接入前先明确 Kit 与宿主应用的职责划分：

| 职责归属 | 由 FinWork Kit 负责 | 由宿主应用负责 |
| --- | --- | --- |
| 网络与传输 | — | SSE 建连、重连、超时、取消、接口鉴权与轮次拉取 |
| 状态归并 | 帧解码、流式追加与快照合并、工具与子智能体生命周期、追问与浏览器意图生成 | 持有 `RoundState` 快照、按 `taskId`/`answerId` 路由与提交更新、持久化存储 |
| 界面展示 | 消息布局、Markdown/代码/引用渲染、工具折叠卡片、文件展示、OPC 时间线与详情面板 | 业务弹窗（反馈表单、删除确认）、文件预览/下载接口、追问提交、自定义业务块渲染 |
| 主题与环境 | 组件局部样式与 `--finwork-*` CSS 变量 | React/Ant Design 运行时、Less/动态主题变量、`ConfigProvider` 国际化与弹层容器 |

## 支持的对话模式

Kit 统一覆盖两类智能体执行模式，并在实时流与历史回放阶段输出一致的数据模型：

| 对话模式 | `kind` | 状态数据（SDK） | 主渲染组件（UI） |
| --- | --- | --- | --- |
| 普通对话 | `'ordinary'` | `OrdinaryRoundState`（`contentList`、`activeContentId`、`referenceList`、`pendingQuestion`、`completion`、`executionUsage`、`suggestedQuestions`） | `MessageItem` + `AiMessage` + `MessageContentList` |
| OPC 协作对话 | `'opc'` | `OpcRoundState`（`timeline`、`replies`、`assignments`、`contentList`、`summary`、`completion`、`executionUsage`） | `MessageItem(role="opc_assistant")` + `OpcAnswer` / `OpcRound` + `OpcExpertPanel` |

## 选择接入方式

1. **仅使用 UI 组件**：你的应用已有自己的状态格式或适配器，只需把数据映射为对应 props，前往 [快速开始](/guide/getting-started) 与 [组件总览](/reference/overview)。
2. **使用 SDK + UI 组件（推荐新接入）**：从零接入 SSE 事件流与历史详情回放，建议依次阅读 [快速开始](/guide/getting-started) → [SDK 概览](/sdk/overview) → [对接组件](/sdk/components)。
3. **仅在后端或测试中使用纯逻辑 SDK**：在 Node ESM 中只导入 `chat/core-sse` 与 `chat/core-detail`，无需安装或加载 Antd 与 CSS，直接查阅 [SDK 概览](/sdk/overview)。
