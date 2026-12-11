---
title: 消息内容
description: 内容列表分发、正文、思考、轻量化工具执行卡片、压缩提示、追问回显与过程拆分。
---

# 消息内容

`MessageContentList` 与 `MessageContentItem` 按 `item.type` 自动分发全部 7 种内置消息内容块，同时支持通过 `renderers`、`renderItem`、`renderUnknown` 扩展任意业务块。每个原子内容组件（`AssistantContent`、`ThinkContent`、`ToolExecutionCard` 等）也可以单独导入组合。

<code src="../examples/message-content.tsx"></code>

## 内置类型映射与工具生命周期

### 内置 7 种 `item.type`

| `item.type` | 默认渲染组件 | 关键读取字段与默认行为 |
| --- | --- | --- |
| `THINK_MSG` | `ThinkContent` | 读取 `content`，按 `isStreaming` 控制扫光标题；默认流式纯文本 |
| `ASSISTANT_MSG` | `AssistantContent` | 读取 `content.trim()`（为空隐藏），默认使用 `StreamingMarkdownRenderer` 并支持引用编号 |
| `TOOL_CALL` | `ToolExecutionCard` | **命令工具**（`BASH` / `EXECUTE_SHELL_COMMAND` / `EXECUTE_PYTHON_CODE`）按生命周期阶段显示文案并合并 `input`/`delta`/`output`/`stdout`/`stderr`/`returncode`/`error`；**内置工具**（`READ` / `WRITE` / `EDIT` / `GREP` / `GLOB` / `SKILL` / `TEAMASSIGN` 等）自动匹配中文状态文案与图标；**MCP 工具**（`mcp__<server>__<tool>`）解析并展示服务名与工具名；支持通过 `isToolExecutionFailed` 与 `getToolOutputDetails` 统一展示失败状态与输出详情 |
| `TOOL_RESPONSE` | `ToolExecutionCard`（命令工具） / 隐藏（非命令） | 当无前置 `TOOL_CALL` 的独立命令 `TOOL_RESPONSE`（`BASH` / `EXECUTE_SHELL_COMMAND` / `EXECUTE_PYTHON_CODE`）存在时，默认使用 `ToolExecutionCard` 渲染执行详情与状态（已合并到前置 `TOOL_CALL` 时不重复渲染）；非命令 `TOOL_RESPONSE` 默认隐藏，同时仍保留旧 `ToolCallResponse` 导出以兼容自定义渲染器 |
| `SUBAGENTS` | `MultiSubAgentCard` | 读取 `subAgentRenderConfig.subAgentList`，点击单项触发 `onSubAgentSelect(subagent, item)` |
| `CONTEXT_COMPRESS` | `ContextCompressContent` | 根据 `contextCompressStatus`、`isAnswerStreaming`、`isLatestContextCompress` 映射为压缩中/成功/失败/未完成 |
| `ASK_USER_QUESTION` | `AskUserQuestionContent` | 读取 `question`、`options` 与 `userAnswer`；仅当 `userAnswer` 非空时回显已答卡片 |

### `ToolExecutionCard` 文案与失败判定规则

针对命令工具（`BASH`、`EXECUTE_SHELL_COMMAND` 与 `EXECUTE_PYTHON_CODE`，不区分大小写）、内置工具与 MCP 工具，内置调度如下规则：

1. **标题文案**
   - `EXECUTE_PYTHON_CODE`：`正在输入参数` → `等待执行结果` → `代码执行完成` / `代码执行失败`（代码执行不展示单行代码预览）
   - `BASH` / `EXECUTE_SHELL_COMMAND`：`正在输入参数` → `等待执行结果` → `命令执行完成` / `命令执行失败`（附带命令单行预览）
   - **内置工具**（如 `WRITE` / `READ_FILE` / `EDIT` / `GREP` / `GLOB` / `SKILL` / `TEAMASSIGN`）：按运行态/完成态展示中文标签（如 `正在写入文件` → `文件写入完成`）；失败时将末尾「完成」替换为「失败」（如 `文件写入失败`，或 `<工具名>失败`）。
   - **MCP 工具**：`正在调用 MCP : <server> - <tool>` → `调用 MCP 完成 : <server> - <tool>` / `调用 MCP 失败 : <server> - <tool>`。
2. **阶段判断**：若工具未收到 `responseReceived` 且 `inputComplete`/`inputEnded` 为真且仍在流式，显示「等待执行结果」；若参数仍在流式输出且未 `inputComplete`，显示「正在输入参数」；收到 `responseReceived` 或失败/退出流式后显示完成/失败。
3. **失败判定（`isToolExecutionFailed`）**：满足以下任一条件即标记 `data-failed="true"` 并启用错误前景色：`state` / `status`（忽略大小写）为 `error` / `timeout` / `cancelled` / `uncompleted` / `failed`；`error` 字段为非空字符串；或 `returncode`（含 `output.returncode`）为非零整数。
4. **单行预览与详情（`getToolOutputDetails`）**：命令工具取 `input.command` / `delta.command`；其他工具按工具对应的字段优先读取 `input` 并回退至 `delta`（`file_path` 仅展示文件名），头部使用 CSS 单行省略；展开后依次显示非空的 `input`、`output`、`stdout`、`stderr`、`error`（按输出文本自动去重），全空时占位 `/`。

> 新接入建议直接使用 `ToolExecutionCard`（`MessageContentList` 已默认切换至该卡片）；`ToolCallMsg` 与 `ToolCallResponse` 仍保留导出以兼容既有业务渲染器。

## API

除返回 `Fragment` 的 `MessageContentList` 与 `MessageContentItem` 外，以下组件均支持 `className?: string` 和 `style?: CSSProperties`。

### 共用展开属性

`ThinkContent`、`ToolExecutionCard`、`ToolCallResponse`、`MessageCollapse`、`TaskCompletedSplit`、`MultiSubAgentCard` 均支持受控与非受控模式：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| expanded | `boolean` | — | 受控展开状态；传入后需在 `onExpandedChange` 中自行更新 |
| defaultExpanded | `boolean` | `false`（`MultiSubAgentCard` 为 `true`） | 非受控初始展开状态 |
| onExpandedChange | `(expanded: boolean) => void` | — | 展开状态变更回调 |

### MessageContent 数据结构

泛型 `T extends MessageContent` 可保留业务附加字段（如 `auditId`、`extraMeta`），在 `renderers`、`renderItem` 与 `onSubAgentSelect` 中原样取回。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 内容条目唯一标识 |
| type | `string` | 是 | 内容类型，也用作 `renderers` 映射键 |
| msg_content_id | `string` | 否 | 服务端内容标识，流式匹配与 `conclusionId` 拆分时优先于 `id` |
| content | `string` | 否 | 回答正文或思考文本 |
| input | `unknown` | 否 | 工具调用完整参数 |
| output | `unknown` | 否 | 工具执行输出 |
| delta | `Readonly<Record<string, unknown>>` | 否 | 工具流式参数片段（命令工具用于单行预览与参数回退） |
| state / status | `string` | 否 | 工具状态（`error` / `timeout` / `cancelled` / `uncompleted` / `failed` 视为失败） |
| error | `string` | 否 | 工具执行错误文本 |
| stdout / stderr | `string` | 否 | 命令工具标准输出 / 标准错误 |
| returncode | `number \| string` | 否 | 命令工具退出码，非零数字标记失败 |
| inputComplete / responseReceived / inputEnded | `boolean` | 否 | 命令工具生命周期标记 |
| tool_call_name / tool_result_name | `string` | 否 | 工具调用名 / 工具结果名 |
| contextCompressStatus | `'unfinished' \| 'success' \| 'failed'` | 否 | 上下文压缩状态 |
| question | `string` | 否 | 追问问题文本 |
| options | `readonly { id: string; text: string }[]` | 否 | 追问可选项 |
| userAnswer | `{ optionId?: string; userMessage?: string }` | 否 | 用户已提交答案（为空时不回显） |
| subAgentRenderConfig | `{ subAgentList: readonly SubAgent[] }` | 否 | 子智能体列表，详见 [子智能体](/reference/subagents) |

### MessageContentList

继承 `MessageContentItem` 的渲染与受控展开配置（但不直接接收单项专有的 `item`、`isStreaming`、`isAnswerStreaming`、`isLatestContextCompress`、`refAnchors`，这五项由列表统一计算分发）。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| list | `readonly T[]` | 必填 | 按展示顺序排列的内容条目数组 |
| streamingAssistantContentId | `string` | — | 当前正在流式输出的条目 `msg_content_id` 或 `id`；流结束时置空 |
| getItemKey | `(item: T) => string` | `getContentKey` | 生成条目 React key |
| renderItem | `(props: MessageContentItemProps<T>, defaultContent: ReactNode) => ReactNode` | — | 统一包裹或替换任意条目的外层容器 |
| conclusionId | `string` | — | 匹配到对应条目后将其抽离为下方结论，其余条目收进过程面板；未匹配时不拆分 |
| processTitle | `ReactNode` | `'执行过程'` | 过程折叠面板标题（常用于展示耗时，如 `'执行过程 · 3 秒'`） |
| processExpanded | `boolean` | — | 过程面板受控展开状态 |
| defaultProcessExpanded | `boolean` | `false` | 过程面板非受控初始展开状态 |
| onProcessExpandedChange | `(expanded: boolean) => void` | — | 过程面板展开状态变更回调 |

### MessageContentItem

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| item | `T` | 必填 | 单条内容对象 |
| isStreaming | `boolean` | `false` | 当前条目是否处于流式输出中 |
| isAnswerStreaming | `boolean` | — | 整轮回答是否仍在输出（用于上下文压缩中判断） |
| isLatestContextCompress | `boolean` | — | 是否为轮次中最后一条压缩块 |
| renderers | `MessageContentRenderers<T>` | — | 按 `type` 覆盖或扩展渲染器；返回 `null` 隐藏该项 |
| renderUnknown | `(props: MessageContentItemRenderProps<T>) => ReactNode` | — | 未识别 `type` 时的回退渲染；默认隐藏 |
| renderContent | `(content: string, isStreaming: boolean) => ReactNode` | — | 接管回答正文渲染 |
| renderMarkdown | `MessageTextRenderer` | — | 兼容旧属性，优先级低于 `renderContent` |
| renderText | `MessageTextRenderer` | — | 接管思考文本渲染 |
| refAnchors | `MessageReferenceAnchor[]` | — | 当前条目的引用编号（列表会自动注入） |
| renderReference | `(anchor: MessageReferenceAnchor) => ReactNode` | — | 接管引用角标渲染（通常返回 `ReferenceAnchor`） |
| onCopy | `(text: string) => void \| Promise<void>` | — | 接管代码块与工具详情复制动作 |
| contentExpandedMap | `Readonly<Record<string, boolean>>` | — | 跨条目展开映射表 |
| onContentExpandedChange | `(key: string, expanded: boolean) => void` | — | 受控折叠变更回调（命令工具使用 `getContentKey(item)`，其余使用 `getContentCollapseKey(item)`；旧工具参数/输出分别为 `${key}_input`/`${key}_output`） |
| onSubAgentSelect | `(subagent: SubAgent, item: T) => void` | — | 点击子智能体卡片回调 |
| sendIcon | `ReactNode` | `SendOutlined` | 透传给内置 `AskUserQuestionContent` 的文本回答框右侧图标插槽 |

### ToolExecutionCard

支持共用展开属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| icon | `ReactNode` | 必填 | 头部左侧图标 |
| label | `ReactNode` | 必填 | 头部主标题 |
| preview | `string` | — | 头部单行摘要（`trim()` 后交由单行省略展示） |
| isRunning | `boolean` | `false` | 为 `true` 时标题文字显示流式扫光动效 |
| failed | `boolean` | `false` | 为 `true` 时写入 `data-failed="true"` 并启用错误前景色 |
| details | `readonly { label: string; value: unknown }[]` | 必填 | 详情片段数组；非字符串对象自动 `JSON.stringify(..., 2)`；全部为空时显示 `/` |
| onCopy | `(text: string) => void \| Promise<void>` | 浏览器剪贴板及回退 | 接管单段详情右上角的复制按钮动作 |

### AssistantContent

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | 必填 | 回答正文；`trim()` 为空时返回 `null` |
| isStreaming | `boolean` | `false` | 流式状态（请始终传入累计后的完整字符串） |
| renderContent | `MessageTextRenderer` | — | 自定义替换默认 `StreamingMarkdownRenderer` |
| refAnchors / renderReference / onCopy / overrides | 同 `StreamingMarkdownRenderer` | — | 透传给内置 Markdown 渲染器，见 [Markdown 与引用](/reference/markdown) |

### ThinkContent

支持共用展开属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | 必填 | 思考过程正文 |
| isStreaming | `boolean` | `false` | 为 `true` 时标题默认显示扫光“正在思考中...” |
| title | `ReactNode` | 自动按 `isStreaming` 生成 | 自定义折叠标题 |
| renderContent | `MessageTextRenderer` | — | 替换默认 `StreamingTextRenderer` |

### ContextCompressContent

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| status | `'unfinished' \| 'compressing' \| 'success' \| 'failed'` | 必填 | 压缩状态 |
| label | `ReactNode` | 按状态生成默认文案 | 自定义状态文本 |
| icon | `ReactNode` | 按状态生成默认图标 | 自定义状态图标 |

### AskUserQuestionContent 与 UserQuestionAnswerPreview

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| question | `string` | 必填 | 提问标题 |
| options | `readonly { id: string; text: string }[]` | `[]` | 选项列表（以只读单选回显） |
| answer | `{ optionId?: string; userMessage?: string }` | — | 已选选项或自由文本回答；两者均为空时不渲染 |
| sendIcon | `ReactNode` | `SendOutlined` | 文本回答框右侧图标插槽 |

### UserQuestionInput

纯 props 驱动的交互式追问输入卡片，支持数字键 `1..N` 选选项与 `~`/`\`` 聚焦输入框快捷键、防重复提交锁及失败回滚：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| question | `UserQuestionItem` | 必填 | 追问描述（兼容 `PendingQuestion`） |
| onSubmit | `(answer: UserQuestionSubmitPayload) => Promise<void> \| void` | 必填 | 提交选项或自由文本回调 |
| sendIcon | `ReactNode` | `SendOutlined` | 自定义发送图标 |
| onError | `(error: unknown) => void` | Antd `message.error` | 提交异常处理回调 |
| enableShortcuts | `boolean` | `true` | 是否启用全局键盘快捷键及快捷键提示 |

### RandomNumAvatar

支持 `className` 与 `style`：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| num | `number` | — | 基于 `0..299` 取模生成的确定性黑白线稿头像；缺失或非有限数时回退渲染 `fallback` |
| fallback | `ReactNode` | `null` | `num` 缺失、非有限数或生成异常时的兜底内容 |

### MessageCollapse

支持共用展开属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| title | `ReactNode` | 必填 | 折叠头内容 |
| children | `ReactNode` | — | 展开体内容 |
| ghost | `boolean` | `true` | 是否使用透明无边框模式 |
| destroyInactivePanel | `boolean` | `false` | 收起后是否卸载子节点（长执行过程推荐开启） |
| arrowPlacement | `'start' \| 'end' \| 'inline'` | `'start'` | 箭头在行首、行尾或紧跟标题文字后 |
| extra | `ReactNode` | — | 折叠头右侧扩展区域 |

### TaskCompletedSplit

支持共用展开属性、`ghost` 与 `destroyInactivePanel`，先展示可折叠过程再展示固定结论区。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| title | `ReactNode` | 必填 | 过程折叠面板标题 |
| process | `ReactNode` | 必填 | 过程区域（置于 `MessageCollapse` 内） |
| conclusion | `ReactNode` | 必填 | 结论区域（始终展开显示在过程之后） |

### ToolCallMsg 与 ToolCallResponse（兼容导出）

保留这两个旧组件以兼容依赖它们的外部扩展渲染器：

| 组件 | 属性 | 说明 |
| --- | --- | --- |
| `ToolCallMsg` | `label`（必填）、`detail`、`status`、`isStreaming`、`icon`、`children` | 状态徽章卡片，可把 `children` 放在下方细节区 |
| `ToolCallResponse` | `content`（必填，空串隐藏）、`title`（默认 `'执行结果'`）、`renderContent`、`onCopy`、共用展开属性 | 折叠面板，默认用 `MarkdownCodeBlock(language="bash")` 展示输出 |

## 辅助函数

从 `@lz19.02/finwork-kit/chat/ui` 导出的键值与工具详情辅助函数，用于让宿主的列表 key、展开映射 key 及工具状态判定与组件内置逻辑完全对齐：

| 函数 | 参数 | 返回值 | 说明 |
| --- | --- | --- | --- |
| `getContentKey` | `item: MessageContent` | `string` | 返回 `` `${item.type}_${item.msg_content_id || item.id}` ``，用作列表项 React key 及命令工具受控折叠 key |
| `getContentCollapseKey` | `item: MessageContent` | `string` | 返回 `` `${item.id || item.msg_content_id}_${item.type}` ``，用于非命令工具、思考块与子智能体的受控折叠 key |
| `isToolExecutionFailed` | `item: MessageContent` | `boolean` | 统一判定工具是否失败（覆盖 `state`/`status`、`error` 与非零 `returncode`） |
| `getToolOutputDetails` | `item: MessageContent` | `ToolExecutionDetail[]` | 提取并去重工具的 `output` / `stdout` / `stderr` / `error` 详情段 |
| `formatToolDetail` | `value: unknown` | `string \| undefined` | 将工具参数或输出格式化为字符串（对象自动 `JSON.stringify(..., 2)`） |

```tsx | pure
import { getContentCollapseKey, MessageContentList, type MessageContent } from '@lz19.02/finwork-kit/chat/ui';

// 例如初始化某个工具项默认展开（其他保持折叠）
const initialExpanded = {
  [getContentCollapseKey(firstToolItem)]: true,
};
```

## 扩展内容与过程拆分完整示例

以下可运行示例同时演示：通过泛型保留业务字段、`renderers` 扩展自定义类型、`renderUnknown` 回退、`conclusionId` 过程/结论拆分，以及 `getContentCollapseKey` 驱动受控展开状态。

<code src="../examples/content-extension.tsx"></code>
