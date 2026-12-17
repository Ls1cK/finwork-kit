---
title: 子智能体
description: 使用 MultiSubAgentCard 与 SubAgentListItem 展示普通对话中的多智能体并发集群。
---

# 子智能体

普通对话的 SDK 会将子智能体相关事件归并成 `type="SUBAGENTS"` 内容块。`MultiSubAgentCard` 提供集群级折叠卡片与聚合状态标题，`SubAgentListItem` 负责展示单个智能体卡片、确定性头像与悬浮提示框。

<code src="../examples/subagents.tsx"></code>

## 常见用法

### 方式一：嵌入 `MessageContentList`（推荐）

只需把 `SUBAGENTS` 条目放入 `list` 并传入 `onSubAgentSelect`，点击任意子智能体卡片即可收到选中的 `subagent` 对象与对应的内容条目 `item`，从而打开侧边详情抽屉：

```tsx | pure
import { MessageContentList, type SubAgent } from '@lz19.02/finwork-kit/chat/ui';

<MessageContentList
  list={contentList}
  onSubAgentSelect={(subagent: SubAgent, item) => {
    setSelectedAgent({ subagent, sourceBlockId: item.id });
  }}
/>
```

使用 SDK 时，详情保存在对应组的 `item.subAgentRenderConfig?.subAgentContents[subagent.id]`，其中 `contentList` 和 `activeContentId` 可再次传入 `MessageContentList`。建议只保存选中的组 ID 和成员 ID，每次从最新快照读取详情。成员刚创建时可能尚无内容。

### 方式二：独立定制样式与头像

在需要按角色区分边框颜色或替换头像时，使用 `MultiSubAgentCard` 的 `renderSubAgent` 插槽组合 `SubAgentListItem`：

```tsx | pure
<MultiSubAgentCard
  subagents={agents}
  renderSubAgent={(subagent) => (
    <SubAgentListItem
      subagent={subagent}
      label={subagent.description || '专项分析'}
      color="#2f54eb"
      onSelect={handleOpenSubAgentDetail}
    />
  )}
/>
```

## API

两个组件均支持 `className?: string`、`style?: CSSProperties`，并通过泛型 `T extends SubAgent` 原样透传业务附加字段到回调中。

### SubAgent

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | `string` | 是 | 子智能体唯一标识 |
| description | `string` | 否 | 卡片副标题（`creating` 时固定显示“正在创建...”） |
| random_number | `number` | 否 | 确定性黑白矢量头像编号，有效数字按 `0–299` 取模循环映射，不依赖外网头像资源；若传自定义 `avatar` 则以 `avatar` 优先 |
| prompt | `string` | 否 | 悬浮/聚焦时通过 `Popover` 渲染的 Markdown 任务提示词 |
| creating | `boolean` | 否 | 创建中状态（显示加载图标） |
| excuting | `boolean` | 否 | 执行中状态（沙漏旋转动画；保留当前公开协议字段拼写） |

### MultiSubAgentCard

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| subagents | `readonly T[]` | 必填 | 子智能体数组；为空数组时标题默认展示“正在创建智能体集群...” |
| title | `ReactNode` | 按成员状态聚合生成 | 自定义集群面板标题（覆盖默认聚合图标与文案） |
| onSelect | `(subagent: T) => void` | — | 默认卡片的点击选中回调 |
| renderSubAgent | `(subagent: T, index: number) => ReactNode` | — | 自定义单个子智能体卡片渲染 |
| expanded | `boolean` | — | 受控展开状态 |
| defaultExpanded | `boolean` | `true` | 非受控初始展开状态 |
| onExpandedChange | `(expanded: boolean) => void` | — | 折叠面板展开变化回调 |
| ghost | `boolean` | `false` | 透传 `MessageCollapse` 属性（当前集群卡片固定采用带边框面板样式） |

### SubAgentListItem

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| subagent | `T` | 必填 | 子智能体对象 |
| label | `ReactNode` | `'智能体'` | 卡片主标题 |
| avatar | `ReactNode` | 依据 `random_number` 或默认机器人图标 | 自定义左侧头像节点 |
| color | `string` | 沿用主题边框与主色变量 | 覆盖按钮边框色、状态图标色与「任务结束」标签色 |
| prompt | `ReactNode` | 读取 `subagent.prompt` 经 `MarkdownViewer` 渲染 | 覆盖悬浮/聚焦 `Popover` 内容 |
| onSelect | `(subagent: T) => void` | — | 点击回调；**当 `onSelect`、`prompt` 与 `subagent.prompt` 均为空时自动禁用按钮** |
