---
title: 消息操作
description: 组合 MessageActions 操作按钮组、SuggestedQuestions 推荐追问与 ChatCompletedResult 完成结果。
---

# 消息操作

本组组件负责消息底部的交互操作栏、完成状态与推荐追问展示。按钮的反馈表单、弹窗、接口请求与禁用状态由宿主自行管理并回传 props。

<code src="../examples/message-actions.tsx"></code>

## 常见组合位置

| 组件 | 普通对话建议位置 | OPC 对话建议位置 |
| --- | --- | --- |
| `ChatCompletedResult` | `AiMessage.footer`（与 `MessageActions` 通过 `actions` 组合） | `OpcAnswer.timelineFooter`（`status` 建议移至 `timelineFooterStatus`） |
| `MessageActions` | 放入 `AiMessage.footer` 或 `ChatCompletedResult.actions` | 放入 `ChatCompletedResult.actions` 或自定义 `timelineFooter` |
| `SuggestedQuestions` | `AiMessage.suggestions` | `OpcAnswer.footer`（渲染在时间线外下方） |

### 在普通对话与 OPC 页脚中的区别写法

`ChatCompletedResult.status` 支持 `success`、`error`、`timeout` 和 `uncompleted`。当 SDK 返回 `cancelled` 时，可以省略图标并显示“已中断”。OPC 的 `timelineFooterStatus` 可以直接接收 `cancelled`。

```tsx | pure
import { ChatCompletedResult, MessageActions, OpcAnswer } from '@lz19.02/finwork-kit/chat/ui';

// 1. 普通对话：在 ChatCompletedResult 上直接展示状态图标、文案、耗时和操作按钮
<ChatCompletedResult
  status={completion.status === 'cancelled' ? undefined : completion.status}
  message={completion.message || (completion.status === 'cancelled' ? '已中断' : undefined)}
  usage={['耗时 3.2 秒', '总计 1,280 tokens']}
  actions={<MessageActions actions={actions} />}
/>;

// 2. OPC 对话：图标交给时间线左侧 timelineFooterStatus，ChatCompletedResult 省略 status 避免图标重复
<OpcAnswer
  timeline={timeline}
  timelineFooterStatus={completion.status}
  timelineFooter={
    <ChatCompletedResult
      message={completion.message}
      usage={['耗时 5.4 秒']}
      actions={<MessageActions actions={actions} />}
    />
  }
/>;
```

## API

以下三个组件均支持 `className?: string` 和 `style?: CSSProperties`。

### MessageActions

按顺序渲染一组轻量化小号图标/文字按钮，每个按钮自动包裹 `Tooltip`，点击时自动调用 `stopPropagation()` 与 `preventDefault()`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| actions | `readonly MessageAction[]` | 必填 | 按顺序渲染的操作按钮数组 |
| children | `ReactNode` | — | 追加在操作按钮之后的补充元素 |

#### MessageAction

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| key | `string` | 是 | React key 与唯一标识 |
| label | `string` | 是 | Tooltip 提示与按钮 `aria-label`；未提供 `icon` 时直接作为按钮文字 |
| onClick | `() => void` | 是 | 点击回调 |
| icon | `ReactNode` | 否 | 按钮图标 |
| active | `boolean` | 否 | 激活高亮态（同时设置 `aria-pressed={active}`） |
| loading | `boolean` | 否 | 加载态（可用于提交反馈期间防重） |
| disabled | `boolean` | 否 | 禁用态 |

### SuggestedQuestions

推荐追问列表；当 `questions` 为空数组时自动返回 `null`。点击选项时会阻止冒泡并回调 `onSelect(question)`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| questions | `readonly string[]` | 必填 | 推荐追问文案列表 |
| title | `ReactNode` | `'推荐追问'` | 区域标题 |
| disabled | `boolean` | `false` | 禁用所有追问按钮（如流式输出中或只读分享态） |
| onSelect | `(question: string) => void` | 必填 | 点击某条追问时回传该问题字符串 |

### ChatCompletedResult

展示任务完成状态图标、状态描述、补充操作区与 token/耗时摘要。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| status | `'success' \| 'error' \| 'timeout' \| 'uncompleted'` | — | 对应显示成功、失败或时钟图标并应用语义色；省略时不渲染图标与语义色（适合放在 OPC `timelineFooter` 内） |
| message | `ReactNode` | — | 状态文案；当 `status` 与 `message` 均为空时隐藏该片段，仅渲染 `actions` |
| actions | `ReactNode` | — | 同行右侧的操作区域（可传入 `MessageActions`） |
| usage | `readonly ReactNode[]` | `[]` | 第二行逐项展示耗时、token 用量等汇总信息 |
| children | `ReactNode` | — | 底部补充扩展区域 |
