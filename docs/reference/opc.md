---
title: OPC 协作对话
description: 组合团长回复、任务派发、团员回传、时间线完成页脚与专家执行详情面板。
---

# OPC 协作对话

OPC 多专家协作对话包含“团长推进—任务派发—团员回传—完成页脚”时间线与可切换成员/任务的详情抽屉：

- **统一消息列表场景**：在 `MessageItem(role="opc_assistant")` 内传入 `OpcAnswer`。
- **独立单轮场景**（如分享页或单任务调试页）：直接使用 `OpcRound`（内置锚点 `id`、`userMessage` 与 `OpcAnswer`）。
- **纯时间线场景**：如果宿主已有外层错误区与页脚容器，只使用 `OpcTimeline`。
- **详情抽屉场景**：点击派发或回传状态触发 `onOpenExecution(target)`，再打开 `OpcExpertPanel` 展示对应专家与任务明细。

<code src="../examples/opc-conversation.tsx"></code>

## 时间线完成页脚与状态图标

当一轮协作完成并需要展示产出文件或 `ChatCompletedResult` 时，推荐通过 `timelineFooter` 插入到时间线 `<ol>` 末尾，同时把终态传给 `timelineFooterStatus`：

```tsx | pure
import { ChatCompletedResult, OpcAnswer, OutputFilesCollapse } from '@lz19.02/finwork-kit/chat/ui';

<OpcAnswer
  timeline={timeline}
  timelineFooterStatus={completion?.status}
  timelineFooter={
    <>
      <OutputFilesCollapse outputFiles={outputFiles} skillFiles={skillFiles} />
      {completion && (
        <ChatCompletedResult
          // 图标已由时间线左侧 timelineFooterStatus 统一展示，这里省略 status 避免重复图标
          message={completion.message}
          usage={usageLabels}
          actions={feedbackActions}
        />
      )}
    </>
  }
  footer={suggestedQuestionsNode}
  onOpenExecution={handleOpenExecution}
/>
```

`timelineFooterStatus` 对时间线页脚左侧圆标与语义色的映射规则如下：

| `timelineFooterStatus` | 左侧图标 | 图标语义色 |
| --- | --- | --- |
| `'success'` | `CheckCircleOutlined` | `@success` |
| `'error'` | `CloseCircleOutlined` | `@error` |
| `'timeout'` / `'uncompleted'` | `ClockCircleOutlined` | `@warning` |
| `'cancelled'` / 其他状态 / 未传 | `InfoCircleOutlined`（默认图标） | 中性次级色 `@secondary` |

## API

`OpcAnswer`、`OpcTimeline`、`OpcRound` 和 `OpcExpertPanel` 支持 `className?: string` 和 `style?: CSSProperties`。

### OpcAnswer

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| timeline | `readonly OpcTimelineEntry[]` | 必填 | 按展示顺序排列的时间线节点 |
| timelineFooter | `ReactNode` | — | 插入时间线 `<ol>` 末尾的页脚条目（如完成结果、输出文件卡片） |
| timelineFooterStatus | `OpcStatusKind` | — | 控制 `timelineFooter` 左侧图标与语义色 |
| contentList | `readonly MessageContent[]` | — | 公共消息内容；组件仅从中筛选 `ASK_USER_QUESTION` 在时间线下方复用问答回显 |
| sendIcon | `ReactNode` | `SendOutlined` | 透传给时间线下方 `ASK_USER_QUESTION` 问答回显的文本回答框右侧图标插槽 |
| error | `ReactNode` | — | 轮次错误内容（通过 `ChatErrorNotice` 左对齐渲染，不附加时间线缩进；有值时自动抑制 `processing` 插槽，`footer` 仍由调用方控制） |
| processing | `ReactNode` | — | 时间线与错误区之后的进行中指示器（按正文列对齐；存在 `error` 时不渲染） |
| footer | `ReactNode` | — | 时间线外部共享页脚（如推荐追问 `SuggestedQuestions`） |
| onOpenExecution | `(target: OpcExecutionTarget) => void` | — | 点击任务或回传状态入口回调；省略时仅作静态状态展示 |

> 当 `timeline` 为空、`contentList` 中无问答、且 `timelineFooter` / `error` / `processing` / `footer` 均为空时，`OpcAnswer` 自动返回 `null`。

### OpcTimeline

只渲染有序时间线 `<ol>` 与可选 `timelineFooter`，接收 `timeline`、`timelineFooter`、`timelineFooterStatus`、`onOpenExecution`、`className` 和 `style`。

### OpcRound

独立展示单轮协作对话，继承 `OpcAnswer` 全部属性并新增：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| id | `string` | — | 同时写入根节点 `id` 与 `data-chat-row-id`，用于定位滚动锚点 |
| userMessage | `ReactNode` | — | 轮次开头的用户提问节点（可传入 `UserMessage`） |

### OpcTimelineEntry 结构

每条节点需要本轮内唯一且流式更新期间保持稳定的 `id`，按 `kind` 区分三类节点：

#### 1. `kind: 'leader'`（团长思考/工具过程与总结）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 稳定节点 ID |
| kind | `'leader'` | 是 | 节点类型 |
| name | `string` | 是 | 团长名称（右侧展示「团长」角色徽章） |
| avatarUrl | `string` | 否 | 团长头像地址 |
| isStreaming | `boolean` | 否 | 是否仍在流式输出；无内容且流式时显示“正在回复”；**流式阶段直接平铺展开 `process`，完成后自动收起 `process` 并展示 `conclusion`** |
| process | `ReactNode` | 否 | 执行过程节点（通常由 `MessageContentList` 渲染过程块） |
| conclusion | `ReactNode` | 否 | 总结结论节点 |
| content | `string` | 否 | 纯 Markdown 回复文本（当未传 `conclusion` 时用于展示正文） |
| processTitle | `ReactNode` | 否 | 过程折叠面板标题（默认 `'执行过程'`） |
| processExpanded / defaultProcessExpanded / onProcessExpandedChange | `boolean` / 回调 | 否 | 控制团长节点内过程面板的展开状态 |

#### 2. `kind: 'dispatch'`（任务派发卡片）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 稳定节点 ID |
| kind | `'dispatch'` | 是 | 节点类型 |
| name | `string` | 否 | 派发者名称（默认 `'团长'`，固定副标题「任务派发」） |
| avatarUrl | `string` | 否 | 头像地址 |
| assignments | `readonly OpcDispatch[]` | 是 | 派发任务列表（头部右上角自动统计 `N 项任务`） |

其中 `OpcDispatch` 字段如下：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 派发任务 ID，点击查看详情时作为 `{ kind: 'assignment', id }` 返回 |
| member | `string` | 是 | 接收任务的专家名称 |
| avatarUrl | `string` | 否 | 专家头像地址（渲染为 24px 小头像） |
| prompt | `string` | 否 | 任务描述，在卡片内渲染为可展开/收起的折叠摘要 |
| status | `{ status?: OpcStatusKind; label?: string }` | 否 | 派发项状态（在任务行右侧以 `iconOnly` 图标按钮展示） |

#### 3. `kind: 'report'`（团员执行汇报）

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 稳定节点 ID |
| kind | `'report'` | 是 | 节点类型 |
| name | `string` | 是 | 团员专家名称 |
| target | `OpcExecutionTarget` | 是 | 详情跳转目标 `{ kind: 'assignment' \| 'reply', id: string }` |
| avatarUrl | `string` | 否 | 专家头像地址 |
| roleLabel | `ReactNode` | 否 | 角色徽章文案，省略时不展示 |
| note | `string` | 否 | 名称旁的补充备注 |
| status | `{ status?: OpcStatusKind; label?: string }` | 否 | 执行状态与详情按钮 |
| contents | `readonly OpcReportContent[]` | 否 | 多段流式汇报内容（每项 `{ id, content, isStreaming? }`） |
| content | `string` | 否 | 单段补充 Markdown 正文 |

### OpcExpertPanel

用于在右侧栏或抽屉中切换专家、选择任务并展示执行过程。面板内容由调用方传入，组件不请求详情。

例如，专家 A 有任务 1 和 2，专家 B 只有任务 3。从 A 切换到 B 时，需要同时把 `memberId` 改为 B、`tasks` 改为 B 的任务列表、`taskId` 改为 3。若仍选中任务 2，即使传了 `children` 也会显示空态。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| members | `readonly OpcExpertMember[]` | 必填 | 专家下拉列表，每项 `{ id, name, avatarUrl? }` |
| memberId | `string` | — | 当前选中的专家 ID |
| onMemberChange | `(id: string) => void` | 必填 | 切换专家回调，宿主需同步切换 `tasks` 与默认 `taskId` |
| tasks | `readonly OpcExpertTask[]` | 必填 | 当前专家的任务列表，每项 `{ id, prompt? }`（通过下拉菜单展示，自动带 `#01`、`#02` 序号与选中对勾） |
| taskId | `string` | — | 当前选中任务 ID；`member` 或 `task` 不匹配时展示“暂无专家执行记录”空态 |
| onTaskChange | `(id: string) => void` | 必填 | 切换任务回调 |
| status | `{ status?: OpcStatusKind; label?: string }` | — | 展示在任务栏右侧的状态标签 |
| headerAction | `ReactNode` | — | 面板右上角宿主动作（如关闭按钮） |
| scrollRef | `Ref<HTMLDivElement>` | — | 面板滚动视口 ref（用于自动贴底/回顶滚动控制） |
| contentRef | `Ref<HTMLDivElement>` | — | 滚动容器内部包裹 `children` 的节点 ref（便于配合 `ResizeObserver` 监听内容增高） |
| children | `ReactNode` | — | 专家执行明细（可组合 `TaskCompletedSplit` 与 `MessageContentList`） |

> 给 `OpcExpertPanel` 外层容器明确高度约束（如固定高抽屉、Modal 内容区或 `flex: 1; min-height: 0`），内部的 `.scroll` 滚动区域才能独立滚动并保留滚动条稳定槽位。

### OpcAvatar 与 OpcStatus

| 组件 | 属性 | 说明 |
| --- | --- | --- |
| `OpcAvatar` | `role?: 'leader' \| 'worker'`（默认 `'worker'`）、`src?: string`、`size?: number`（默认 `32`） | 无 `src` 时按角色显示默认团队/成员图标 |
| `OpcStatus` | `status?: OpcStatusKind`、`label?: string`、`iconOnly?: boolean`、`action?: { member: string; onClick: () => void }` | 提供 `action` 时渲染可聚焦状态按钮并附带箭头与悬停提示；`iconOnly` 且未传 `status` 时回退 `FileSearchOutlined` |

`OpcStatusKind` 支持 9 种状态：`'idle'`、`'started'`、`'running'`（带扫光动效）、`'completed'`、`'success'`、`'error'`、`'cancelled'`（`'已中断'`）、`'timeout'`、`'uncompleted'`。

### 辅助函数

- `getOpcExpertStatus(reply, assignment, isRoundStreaming)`：统一计算 OPC 专家状态与中文文案（`cancelled` → `'已中断'`，非流式运行态收敛为 `'未完成'`，无回复且非流式回退 `'无结束记录'`）。
- `getOpcExecutionTarget(replyId, assignment?)`：优先返回 `{ kind: 'assignment', id: assignment.id }`，否则回退 `{ kind: 'reply', id: replyId }`。

## 与 SDK 对接流程

1. 使用 `replayTaskRecords` 或 `reduceStreamBatch` 获得 `OpcRoundState`，调用 `groupOpcTimeline(state)` 与 `isOpcBlockStreaming(block)` 构造 `OpcTimelineEntry[]`，完整适配代码见 [SDK 对接组件](/sdk/components#opc-时间线与详情)。
2. 统一消息列表中用 `<MessageItem role="opc_assistant"><OpcAnswer ... /></MessageItem>` 渲染；有独立页面需求时用 `OpcRound`。
3. 在 `onOpenExecution(target)` 中保存当前轮次与 `target`，调用 `resolveOpcExecution(state, target)` 查询对应的 `assignment` 与 `reply`，提取该专家及名下任务喂给 `OpcExpertPanel`。
4. 流式阶段若专家仍在回复，在 `OpcExpertPanel` 内直接渲染 `MessageContentList`；回复结束后再改用 `TaskCompletedSplit` 折叠过程并突出结论，并按 `taskId` 持久化过程面板展开态。
