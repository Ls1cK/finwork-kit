---
title: 组件总览
description: FinWork Kit 的组件层级关系、按需选型指南、完整清单与通用扩展机制。
---

# 组件总览

所有 UI 组件与展示辅助函数均从 `@lz19.02/finwork-kit/chat/ui` 导出。组件层完全通过 props、回调与渲染插槽与宿主通信，不依赖全局 store 或网络请求，可用于普通多轮对话、OPC 多专家协作对话以及独立的 Markdown / 代码展示。

## 从场景选型

| 已有数据或需求 | 推荐组合与用法 | 详情页 |
| --- | --- | --- |
| 整轮普通对话（用户 + 助手） | `MessageItem` 包裹 `UserMessage` 与 `AiMessage`；正文交由 `MessageContentList` 分发 | [消息布局](/reference/messages) |
| 单条回答正文 / 独立思考 / 单次工具卡片 | 直接使用 `AssistantContent`、`ThinkContent`、`ToolExecutionCard` 或 `AskUserQuestionContent` | [消息内容](/reference/content) |
| 需要用户在当前轮选择选项或输入补充信息 | 用 `UserQuestionInput` 收集答案，提交成功后由列表或 `UserQuestionAnswerPreview` 回显 | [交互追问](/reference/content#userquestioninput) |
| 子智能体集群状态与悬停详情 | 在 `MessageContentList` 传 `SUBAGENTS` 块，或独立使用 `MultiSubAgentCard` / `SubAgentListItem` | [子智能体](/reference/subagents) |
| OPC 多专家协作时间线与执行详情抽屉 | 统一列表内用 `MessageItem(role="opc_assistant")` + `OpcAnswer`（或独立 `OpcRound`），详情区用 `OpcExpertPanel` | [OPC 协作对话](/reference/opc) |
| 上传附件与产出文件 / 技能包 | `MessageFileList` 放入 `UserMessage.files`；`OutputFilesCollapse` 放入 `AiMessage.output` 或 OPC 页脚 | [文件展示](/reference/files) |
| 点赞反馈按钮、推荐追问与完成状态 | 组合 `MessageActions`、`ChatCompletedResult` 与 `SuggestedQuestions` | [消息操作](/reference/actions) |
| 纯 Markdown、代码块、引用来源气泡 | `MarkdownViewer`、`StreamingMarkdownRenderer`、`MarkdownCodeBlock`、`CodeViewer`、`ReferenceAnchor` | [Markdown 与引用](/reference/markdown) |

## 组件组合架构

```text
普通对话轮次
MessageItem (role="user" | "assistant" | "system")
├── UserMessage
│   └── files: MessageFileList → MessageFileCard
└── AiMessage
    ├── children: MessageContentList
    │   ├── THINK_MSG       → ThinkContent → StreamingTextRenderer
    │   ├── ASSISTANT_MSG   → AssistantContent → StreamingMarkdownRenderer → ReferenceAnchor
    │   ├── TOOL_CALL       → ToolExecutionCard
    │   ├── TOOL_RESPONSE   → ToolExecutionCard（独立命令结果）
    │   ├── SUBAGENTS       → MultiSubAgentCard → SubAgentListItem
    │   ├── CONTEXT_COMPRESS→ ContextCompressContent
    │   └── ASK_USER_QUESTION → AskUserQuestionContent
    ├── output: OutputFilesCollapse → SkillOutputCard
    ├── footer: ChatCompletedResult → MessageActions
    └── suggestions: SuggestedQuestions

OPC 协作对话轮次
MessageItem (role="opc_assistant") 或 OpcRound
└── OpcAnswer
    ├── timeline: OpcTimeline
    │   ├── kind="leader"   → OpcAvatar + MessageCollapse / 流式内容
    │   ├── kind="dispatch" → OpcAvatar + OpcStatus (iconOnly) + 任务描述折叠
    │   ├── kind="report"   → OpcAvatar + OpcStatus + StreamingMarkdownRenderer
    │   └── timelineFooter (+ timelineFooterStatus) → ChatCompletedResult / OutputFilesCollapse
    ├── contentList (ASK_USER_QUESTION) → MessageContentList
    └── 详情抽屉/侧栏: OpcExpertPanel → TaskCompletedSplit / MessageContentList
```

## 完整导出清单

### 布局与消息展示

| 导出符号 | 类别 | 核心职责与常用属性 | 文档 |
| --- | --- | --- | --- |
| `MessageItem` | 组件 | 消息外层语义容器：`role`（写入 `data-message-role`）、`header`、`children`、`footer` | [消息布局](/reference/messages) |
| `UserMessage` | 组件 | 用户消息与超 320px 自动折叠：`content`、`skillName`、`files`、`extra`、`metadata`、`onCopy` | [消息布局](/reference/messages) |
| `AiMessage` | 组件 | 助手消息壳层：`title`、`avatar`、`connecting`、`processing`、`error`、`children`、`output`、`footer`、`suggestions` | [消息布局](/reference/messages) |
| `ChatErrorNotice` | 组件 | 统一回答中断错误提示（基于 Ant Design `Alert`）：`title`、`message`、`icon` | [消息布局](/reference/messages) |
| `SystemMessage` | 组件 | 居中系统提示：`children` | [消息布局](/reference/messages) |

### 内容分发、折叠与子智能体

| 导出符号 | 类别 | 核心职责与常用属性 | 文档 |
| --- | --- | --- | --- |
| `MessageContentList<T>` | 组件 | 内容数组自动分发、引用全局编号与过程/结论拆分：`list`、`streamingAssistantContentId`、`conclusionId`、`renderers`、`renderItem` | [消息内容](/reference/content) |
| `MessageContentItem<T>` | 组件 | 单条内容分发：`item`、`isStreaming`、`isAnswerStreaming`、`renderers`、`renderUnknown`、`renderContent` | [消息内容](/reference/content) |
| `AssistantContent` | 组件 | 回答正文渲染（空白内容自动隐藏）：`content`、`isStreaming`、`renderContent`、`refAnchors`、`renderReference` | [消息内容](/reference/content) |
| `ThinkContent` | 组件 | 思考过程折叠块（流式带扫光与省略号动效）：`content`、`isStreaming`、`title`、展开属性 | [消息内容](/reference/content) |
| `ToolExecutionCard` | 组件 | 轻量化可折叠工具执行卡片（支持单行预览、多段详情复制与错误态）：`icon`、`label`、`preview`、`isRunning`、`failed`、`details` | [消息内容](/reference/content) |
| `ToolCallMsg` | 组件 | 兼容旧版工具状态卡片：`label`、`detail`、`status`、`isStreaming`、`icon`、`children` | [消息内容](/reference/content) |
| `ToolCallResponse` | 组件 | 兼容旧版工具结果折叠面板：`content`、`title`、`renderContent`、`onCopy`、展开属性 | [消息内容](/reference/content) |
| `ContextCompressContent` | 组件 | 上下文压缩状态提示：`status`、`label`、`icon` | [消息内容](/reference/content) |
| `AskUserQuestionContent` | 组件 | 历史追问及已选答案只读回显：`question`、`options`、`answer` | [消息内容](/reference/content) |
| `MessageCollapse` | 组件 | 通用折叠面板（支持三种箭头位置）：`title`、`arrowPlacement`、`ghost`、`destroyInactivePanel` | [消息内容](/reference/content) |
| `TaskCompletedSplit` | 组件 | 过程面板与结论分隔布局：`title`、`process`、`conclusion`、展开属性 | [消息内容](/reference/content) |
| `MultiSubAgentCard<T>` | 组件 | 子智能体集群折叠列表：`subagents`、`title`、`onSelect`、`renderSubAgent` | [子智能体](/reference/subagents) |
| `SubAgentListItem<T>` | 组件 | 单个子智能体卡片（含悬浮 prompt 预览与确定性头像）：`subagent`、`label`、`avatar`、`color`、`prompt`、`onSelect` | [子智能体](/reference/subagents) |
| `UserQuestionInput` | 组件 | 展示选项与自由输入，处理提交等待与失败重试 | [交互追问](/reference/content#userquestioninput) |
| `UserQuestionAnswerPreview` | 组件 | 独立展示问题、已选选项与补充回答 | [消息内容](/reference/content) |
| `RandomNumAvatar` | 组件 | 根据编号选择固定头像，支持自定义兜底内容 | [消息内容](/reference/content#randomnumavatar) |
| `getContentKey`、`getContentCollapseKey` | 函数 | 生成列表项和受控折叠的键 | [辅助函数](/reference/content#辅助函数) |
| `isToolExecutionFailed`、`getToolOutputDetails`、`formatToolDetail` | 函数 | 判断工具失败、提取输出、格式化详情 | [辅助函数](/reference/content#辅助函数) |

### OPC 协作对话

| 导出符号 | 类别 | 核心职责与常用属性 | 文档 |
| --- | --- | --- | --- |
| `OpcAnswer` | 组件 | 在 `MessageItem(role="opc_assistant")` 内渲染协作回答：`timeline`、`timelineFooter`、`timelineFooterStatus`、`contentList`、`error`、`processing`、`footer`、`onOpenExecution` | [OPC 协作对话](/reference/opc) |
| `OpcTimeline` | 组件 | 仅时间线与可选页脚：`timeline`、`timelineFooter`、`timelineFooterStatus`、`onOpenExecution` | [OPC 协作对话](/reference/opc) |
| `OpcRound` | 组件 | 独立展示一轮协作（含用户消息与回答）：`id`、`userMessage` 及 `OpcAnswer` 全部属性 | [OPC 协作对话](/reference/opc) |
| `OpcExpertPanel` | 组件 | 右侧/抽屉专家执行详情面板：`members`、`memberId`、`onMemberChange`、`tasks`、`taskId`、`onTaskChange`、`status`、`headerAction`、`scrollRef`、`contentRef` | [OPC 协作对话](/reference/opc) |
| `OpcAvatar` | 组件 | 团长（紫色团队图标）与团员头像：`role`、`src`、`size` | [OPC 协作对话](/reference/opc) |
| `OpcStatus` | 组件 | 状态标签及详情触发按钮：`status`、`label`、`iconOnly`、`action` | [OPC 协作对话](/reference/opc) |
| `getOpcExpertStatus`、`getOpcExecutionTarget` | 函数 | 根据回复和派发结果计算显示状态，生成详情定位目标 | [辅助函数](/reference/opc#辅助函数) |

### 文件与操作

| 导出符号 | 类别 | 核心职责与常用属性 | 文档 |
| --- | --- | --- | --- |
| `MessageFileCard<T>` | 组件 | 单文件卡片（预览/下载操作）：`file`、`title`、`icon`、`actions`、`onPreview`、`onDownload`、`downloading` | [文件展示](/reference/files) |
| `MessageFileList<T>` | 组件 | 横向滚动文件列表：`files`、`label`、`getFileKey`、`renderFile`、`onPreview` | [文件展示](/reference/files) |
| `SkillOutputCard<T>` | 组件 | 技能产物卡片（警告色边框、文件夹图标与默认去扩展名标题）：继承 `MessageFileCard` | [文件展示](/reference/files) |
| `OutputFilesCollapse<T>` | 组件 | 技能卡片、可折叠文件列表与整轮下载：`outputFiles`、`skillFiles`、`packageFile`、`downloading`、`onPreviewAll`、`onPreviewSkill`、`onDownload` | [文件展示](/reference/files) |
| `MessageActions` | 组件 | 消息底部操作按钮组：`actions`（`active`/`loading`/`disabled`）、`children` | [消息操作](/reference/actions) |
| `SuggestedQuestions` | 组件 | 推荐追问列表：`questions`、`title`、`disabled`、`onSelect` | [消息操作](/reference/actions) |
| `ChatCompletedResult` | 组件 | 完成态图标、文案、用量与操作区：`status`、`message`、`actions`、`usage`、`children` | [消息操作](/reference/actions) |

### Markdown、代码与引用

| 导出符号 | 类别 | 核心职责与常用属性 | 文档 |
| --- | --- | --- | --- |
| `MarkdownViewer` | 组件 | 完整 Markdown 文档展示：`content`、`overrides`、`options`、`onMeta`、`showImage`、`docMarkdown`、`skipFrontMatter`、`onCopy` | [Markdown 与引用](/reference/markdown) |
| `StreamingMarkdownRenderer` | 组件 | 平滑流式 Markdown（自动修复未闭合语法、跳过 front matter 剥离、隐藏图片）：`content`、`isStreaming`、`refAnchors`、`renderReference`、`onCopy`、`overrides` | [Markdown 与引用](/reference/markdown) |
| `StreamingTextRenderer` | 组件 | 平滑流式纯文本（流式末尾附闪烁光标）：`content`、`isStreaming` | [Markdown 与引用](/reference/markdown) |
| `MarkdownCodeBlock` | 组件 | 可折叠高亮代码块及复制按钮：`code`、`language`、`title`、`collapseKey`、展开属性、`onCopy` | [Markdown 与引用](/reference/markdown) |
| `CodeViewer` | 组件 | 按行缓存、延迟高亮的只读代码渲染器：`content`、`language`、`children`、`className` | [Markdown 与引用](/reference/markdown) |
| `ReferenceAnchor` | 组件 | 来源角标与悬浮分条来源卡片：`anchor`、`title`、`contents` | [Markdown 与引用](/reference/markdown) |
| `extractRefIdsFromText` 等 8 个辅助函数 | 函数 | 引用 ID 提取、整轮/按 ID 编号、锚点替换、front matter 解析与流式预处理 | [Markdown 与引用](/reference/markdown#引用辅助函数) |

所有组件的 props TypeScript 类型均从 `@lz19.02/finwork-kit/chat/ui` 一并导出。`MessageContentList`、`MessageContentItem` 使用 React Fragment，外层容器样式请由宿主传入或包裹提供。

## 通用设计约定

### 1. 内容扩展机制

`MessageContent` 只约束 UI 必需的最小字段（至少包含 `id` 与 `type`），泛型 `T extends MessageContent` 会透传宿主的全部自定义字段：

- **`renderers`**：按 `item.type` 覆盖默认组件，或新增业务自定义类型渲染器；回调返回 `null` 可隐藏该项。
- **`renderItem(props, defaultContent)`**：在所有条目外层统一包裹操作栏、审计标签或选中高亮，同时复用默认内容。
- **`renderUnknown(props)`**：未识别类型的统一回退展示；省略时默认不渲染未知类型。
- **`renderContent(content, isStreaming)`**：在 `MessageContentList` / `MessageContentItem` / `AssistantContent` 上接管正文渲染（兼容旧属性 `renderMarkdown`，优先读取 `renderContent`）。

<code src="../examples/content-extension.tsx"></code>

### 2. 受控与非受控展开状态

`ThinkContent`、`ToolExecutionCard`、`ToolCallResponse`、`MessageCollapse`、`TaskCompletedSplit`、`MultiSubAgentCard`、`MarkdownCodeBlock` 与 `UserMessage` 均遵循同一套展开协议：

- **非受控**：省略 `expanded`，组件内部维护本地 state，可通过 `defaultExpanded` 设置初始值。
- **受控**：传入布尔值 `expanded`，组件本身不再切换内部状态，调用方需在 `onExpandedChange(next)`（或列表的 `onContentExpandedChange(key, next)`）更新并回传新值。
- **列表映射**。直接保存 `onContentExpandedChange(key, expanded)` 返回的键值对。命令工具使用 `getContentKey`，其他工具、思考块与子智能体使用 `getContentCollapseKey`。不同回答分别保存映射，避免相同 ID 的块互相影响。

### 3. 过程与结论拆分

向 `MessageContentList` 传入 `conclusionId` 时，列表会匹配对应的 `msg_content_id || id` 将其抽离为面板下方的“结论”，其余所有条目（包括位置在该条目之后的工具调用或说明）按原序收拢到 `MessageCollapse` 过程面板中。找不到匹配 ID 时不拆分，按原顺序渲染。
