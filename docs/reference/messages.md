---
title: 消息布局
description: 使用 MessageItem、UserMessage、AiMessage、ChatErrorNotice 与 SystemMessage 编排多角色对话列表。
---

# 消息布局

本组组件负责消息列表中的**角色语义与外层排版**：`MessageItem` 提供统一消息容器，`UserMessage`、`AiMessage`、`ChatErrorNotice`、`SystemMessage` 分别承担用户提问、助手回答、中断错误通知与系统通知布局。若需展示 OPC 多专家协作回答，请在 `MessageItem(role="opc_assistant")` 内组合 `OpcAnswer`（详见 [OPC 协作对话](/reference/opc)）。

<code src="../examples/message-layout.tsx"></code>

## 常见组合模式

在实际对话列表中，通常以 `id` 作为 React `key`，按消息角色切换对应内容组件：

```tsx | pure
import {
  AiMessage,
  MessageContentList,
  MessageFileList,
  MessageItem,
  OpcAnswer,
  SystemMessage,
  UserMessage,
} from '@lz19.02/finwork-kit/chat/ui';

function ConversationList({ messages }: { messages: YourMessage[] }) {
  return (
    <>
      {messages.map((msg) => {
        if (msg.role === 'system') {
          return (
            <MessageItem key={msg.id} role="system">
              <SystemMessage>{msg.text}</SystemMessage>
            </MessageItem>
          );
        }

        if (msg.role === 'user') {
          return (
            <MessageItem key={msg.id} role="user">
              <UserMessage
                content={msg.text}
                skillName={msg.skillName}
                files={<MessageFileList files={msg.files} onPreview={openPreview} />}
                metadata={msg.createdAt}
                onCopy={() => copyText(msg.text)}
              />
            </MessageItem>
          );
        }

        if (msg.role === 'opc_assistant') {
          return (
            <MessageItem key={msg.id} role="opc_assistant">
              <OpcAnswer
                timeline={msg.timeline}
                timelineFooter={msg.footerNode}
                timelineFooterStatus={msg.completionStatus}
                contentList={msg.contentList}
                error={msg.error}
              />
            </MessageItem>
          );
        }

        return (
          <MessageItem key={msg.id} role="assistant">
            <AiMessage
              connecting={msg.connecting}
              processing={msg.processing}
              error={msg.error}
              output={msg.outputNode}
              footer={msg.footerNode}
              suggestions={msg.suggestionsNode}
            >
              <MessageContentList
                list={msg.contentList}
                streamingAssistantContentId={msg.activeContentId}
              />
            </AiMessage>
          </MessageItem>
        );
      })}
    </>
  );
}
```

## API

以下组件均支持 `className?: string` 和 `style?: CSSProperties`。

### MessageItem

语义化的 `<article>` 外层容器，会在 DOM 上写入 `data-message-role={role}`，便于测试定位、滚动锚点或外层按角色定制间距。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| role | `'user' \| 'assistant' \| 'opc_assistant' \| 'system'` | 必填 | 消息角色，写入 `data-message-role` |
| header | `ReactNode` | — | 消息顶部插槽（如时间戳、发送者扩展信息） |
| children | `ReactNode` | — | 消息主体（放入 `UserMessage` / `AiMessage` / `OpcAnswer` / `SystemMessage`） |
| footer | `ReactNode` | — | 容器级底部插槽 |

### UserMessage

负责用户输入气泡、附件预览区、技能 `@` 标签、元信息与复制按钮。内部会通过 `ResizeObserver` 测量正文高度：**超过 `320px` 时自动折叠并显示渐变遮罩与「展开更多 / 收起」按钮**。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `ReactNode` | — | 用户消息正文（传入空字符串 `''` 时渲染占位空白；传入 `undefined`/`null` 时隐藏气泡本体） |
| skillName | `string` | — | 气泡内正文前的技能名称 Tag，自动拼接 `@` 前缀 |
| files | `ReactNode` | — | 气泡上方文件区域（通常传入 `<MessageFileList />`） |
| extra | `ReactNode` | — | 文件区域与气泡之间的补充节点 |
| metadata | `ReactNode` | — | 气泡下方左侧元信息（如发送时间） |
| onCopy | `() => void` | — | 提供后在气泡下方显示“复制消息”按钮，内部会阻止事件冒泡 |
| expanded | `boolean` | — | 受控超长折叠展开状态 |
| defaultExpanded | `boolean` | `false` | 非受控初始展开状态 |
| onExpandedChange | `(expanded: boolean) => void` | — | 展开/收起切换回调 |

### AiMessage

负责普通智能体回答头部、主体内容区、产出文件与底部状态的优先级编排。

**状态优先级规则**：
1. **`connecting={true}`**：头部左侧显示加载图标替代 `avatar`，外层标记 `aria-busy="true"`。
2. **存在 `error`**：在 `children` 与 `output` 之后渲染 `ChatErrorNotice`（默认标题「回答中断」，空白/空值描述回退为「请重试。」），同时隐藏 `processingIndicator`、`footer` 与 `suggestions`。
3. **`processing={true}`**（且无 `error`）：将 `footer` 替换为 `processingIndicator`，外层标记 `aria-busy="true"`，`suggestions` 仍正常挂载。
4. 正常完成（无 `error` 且 `processing={false}`）：依次展示 `children` → `output` → `footer` → `suggestions`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| title | `ReactNode` | `'FinWork'` | 头部助手名称 |
| avatar | `ReactNode` | — | 头部头像节点（`connecting` 时被加载图标替换） |
| connecting | `boolean` | `false` | 首包到达前的连接态 |
| processing | `boolean` | `false` | 流式或任务执行中状态 |
| processingIndicator | `ReactNode` | `<LoadingOutlined />` | `processing` 为 `true` 时替代 `footer` 的指示器 |
| error | `ReactNode` | — | 轮次错误描述；有值时渲染 `ChatErrorNotice` 并隐藏 `processingIndicator`、`footer` 与 `suggestions` |
| children | `ReactNode` | — | 回答正文区域（通常传入 `MessageContentList` 或 `AssistantContent`） |
| output | `ReactNode` | — | 正文后的产出文件区（通常传入 `OutputFilesCollapse`） |
| footer | `ReactNode` | — | 操作栏或完成状态（如 `ChatCompletedResult`、`MessageActions`） |
| suggestions | `ReactNode` | — | 推荐追问区域（如 `SuggestedQuestions`） |

### ChatErrorNotice

基于 Ant Design `Alert`（`type="error"`、`showIcon`）封装的统一回答中断错误提示条，同时供 `AiMessage` 与 `OpcAnswer` 内部复用，也支持宿主在自定义页脚等位置直接组合。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| title | `ReactNode` | `'回答中断'` | 错误通知标题 |
| message | `ReactNode` | `'请重试。'` | 错误描述内容；传入仅空白字符串、`null`、`undefined` 或 `false` 时自动回退为 `'请重试。'` |
| icon | `ReactNode` | `<CloseCircleOutlined aria-hidden="true" />` | 左侧错误图标 |

### SystemMessage

居中展示的系统提示条。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| children | `ReactNode` | — | 系统通知或分割说明内容 |
