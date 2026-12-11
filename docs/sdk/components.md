---
title: 对接组件
description: 将实时 RoundState 与历史 ReplayedTaskRecords 完整映射到普通对话与 OPC 协作 UI 组件。
---

# 对接组件

实时流（`core-sse`）与历史回放（`core-detail`）生成完全同构的 `RoundState`。宿主保存原始快照，在渲染层读取并映射给 `chat/ui`，即可同时覆盖实时输出与历史加载。

## SDK 字段到组件 Props 速查

| 模式 | SDK 状态字段 | UI 组件与对应 Props |
| --- | --- | --- |
| 普通对话 | `state.contentList`、`state.activeContentId` | `<MessageContentList list={state.contentList} streamingAssistantContentId={state.activeContentId} />` |
| 普通对话 | `state.status`、`state.error`、`state.completion`、`state.executionUsage`、`state.suggestedQuestions` | `<AiMessage processing={...} error={...} footer={<ChatCompletedResult ... />} suggestions={<SuggestedQuestions questions={state.suggestedQuestions ?? []} ... />} />` |
| 历史文件与提问 | `round.question`、`round.uploadFiles`、`round.outputFiles`、`round.outputPkgFiles`、`round.outputSkillPkgFiles` | `UserMessage`（`files={<MessageFileList files={round.uploadFiles} />}`）+ `OutputFilesCollapse` |
| OPC 协作 | `groupOpcTimeline(state)` | 转换为 `OpcTimelineEntry[]` 传给 `<OpcAnswer timeline={...} />` |
| OPC 完成页脚 | `state.completion`、`round.outputFiles`、`state.executionUsage` | `timelineFooterStatus={state.completion?.status}` + `timelineFooter` 内放 `OutputFilesCollapse` 与省略 `status` 的 `ChatCompletedResult` |
| OPC 详情面板 | `resolveOpcExecution(state, target)`、`isOpcBlockStreaming(block)` | `OpcExpertPanel`（内放 `MessageContentList` 或完成后的 `TaskCompletedSplit`） |

---

## 普通对话完整适配器示例

以下示例将 `OrdinaryRoundState`、历史文件与引用来源完整接入 `AiMessage`、`MessageContentList`、`ReferenceAnchor`、`OutputFilesCollapse`、`ChatCompletedResult` 与 `SuggestedQuestions`：

```tsx | pure
import type { OrdinaryRoundState } from '@lz19.02/finwork-kit/chat/core-sse';
import type { TaskHistoryFile } from '@lz19.02/finwork-kit/chat/core-detail';
import {
  AiMessage,
  ChatCompletedResult,
  MessageContentList,
  OutputFilesCollapse,
  ReferenceAnchor,
  SuggestedQuestions,
} from '@lz19.02/finwork-kit/chat/ui';

export function OrdinaryAnswer({
  state,
  outputFiles = [],
  packageFile,
  skillFiles = [],
  conclusionId,
  onSelectQuestion,
}: {
  state: OrdinaryRoundState;
  outputFiles?: readonly TaskHistoryFile[];
  packageFile?: TaskHistoryFile;
  skillFiles?: readonly TaskHistoryFile[];
  conclusionId?: string;
  onSelectQuestion?: (question: string) => void;
}) {
  const sources = new Map(state.referenceList?.map((source) => [source.referenceId, source]));
  const duration = state.completion?.durationSeconds;
  const totalTokens = state.executionUsage?.total_tokens;
  const completionStatus =
    state.completion?.status && state.completion.status !== 'cancelled'
      ? state.completion.status
      : undefined;

  return (
    <AiMessage
      processing={state.status === 'running'}
      error={state.status === 'error' ? state.error || '执行发生异常' : undefined}
      output={
        <OutputFilesCollapse
          outputFiles={outputFiles}
          packageFile={packageFile}
          skillFiles={skillFiles}
        />
      }
      footer={
        state.completion && (
          <ChatCompletedResult
            status={completionStatus}
            message={state.completion.message}
            usage={[
              ...(duration !== undefined ? [`耗时 ${duration} 秒`] : []),
              ...(totalTokens !== undefined ? [`Tokens ${totalTokens}`] : []),
            ]}
          />
        )
      }
      suggestions={
        onSelectQuestion && state.suggestedQuestions?.length ? (
          <SuggestedQuestions
            questions={state.suggestedQuestions}
            disabled={state.status === 'running'}
            onSelect={onSelectQuestion}
          />
        ) : undefined
      }
    >
      <MessageContentList
        list={state.contentList}
        streamingAssistantContentId={state.activeContentId}
        conclusionId={conclusionId}
        processTitle={duration === undefined ? '执行过程' : `执行过程 · ${duration} 秒`}
        renderReference={(anchor) => {
          const source = sources.get(anchor.referenceId);
          if (!source) return null;
          return (
            <ReferenceAnchor
              anchor={anchor}
              title={source.toolCallName}
              contents={source.references.map(({ published_at, ...item }) => ({
                ...item,
                content: item.content ?? item.summary,
                publishedAt: published_at,
              }))}
            />
          );
        }}
      />
    </AiMessage>
  );
}
```

- `conclusionId`：通常在回答进入最终总结阶段后，传入最后一条正文 `msg_content_id || id` 以自动折叠前置过程；未指定时列表按原序平铺。
- `state.pendingQuestion`：流式提问阶段由宿主渲染 `UserQuestionInput`（`onSubmit` 调用提交接口并在成功后调用[提交追问答案](/sdk/overview#提交追问答案)）；提交后的答案会作为 `ASK_USER_QUESTION` 自动出现在 `contentList` 中，由 `UserQuestionAnswerPreview` / `AskUserQuestionContent` 回显。

---

## OPC 时间线与详情

`groupOpcTimeline(state)` 自动聚合团长过程/正文、同回复派发卡片与团员回传；`isOpcBlockStreaming(block)` 判断文本/工具过程块是否仍在执行；`resolveOpcExecution(state, target)` 根据点击目标提取派发任务与专家执行明细。

```tsx | pure
import { useState } from 'react';
import {
  groupOpcTimeline,
  isOpcBlockStreaming,
  resolveOpcExecution,
  type OpcReply,
  type OpcRoundState,
} from '@lz19.02/finwork-kit/chat/core-sse';
import {
  ChatCompletedResult,
  getOpcExpertStatus,
  MessageContentList,
  OpcAnswer,
  OpcExpertPanel,
  TaskCompletedSplit,
  type OpcExecutionTarget,
  type OpcExpertMember,
  type OpcStatusProps,
  type OpcTimelineEntry,
} from '@lz19.02/finwork-kit/chat/ui';

const statusLabels: Record<OpcReply['status'] | 'idle', string> = {
  idle: '等待执行',
  running: '执行中',
  completed: '已完成',
  cancelled: '已中断',
  uncompleted: '未完成',
  error: '执行失败',
};

function describeStatus(status: OpcReply['status'] | 'idle'): OpcStatusProps {
  return { status, label: statusLabels[status] };
}

export function toOpcTimeline(state: OpcRoundState): OpcTimelineEntry[] {
  return groupOpcTimeline(state).map<OpcTimelineEntry>((entry) => {
    if (entry.kind === 'dispatch') {
      const assignments = entry.assignmentIds.flatMap((id) => {
        const task = state.assignments[id];
        if (!task) return [];
        const reply = task.replyId ? state.replies[task.replyId] : undefined;
        return [{
          id,
          member: reply?.name ?? task.member,
          avatarUrl: reply?.avatarUrl,
          prompt: task.prompt,
          status: describeStatus(reply?.status ?? 'idle'),
        }];
      });
      return {
        id: entry.id,
        kind: 'dispatch',
        name: entry.reply?.name,
        avatarUrl: entry.reply?.avatarUrl,
        assignments,
      };
    }

    if (entry.kind === 'leader') {
      const isStreaming = entry.reply.status === 'running' && entry.content.some(isOpcBlockStreaming);
      const conclusion = isStreaming
        ? undefined
        : entry.content.find((block) => block.type === 'ASSISTANT_MSG' && block.content.trim());
      const processBlocks = entry.content.filter((block) => block !== conclusion);
      return {
        id: entry.id,
        kind: 'leader',
        name: entry.reply.name,
        avatarUrl: entry.reply.avatarUrl,
        isStreaming,
        process: processBlocks.length > 0 ? <MessageContentList list={processBlocks} /> : undefined,
        conclusion: conclusion ? <MessageContentList list={[conclusion]} /> : undefined,
      };
    }

    const target = { kind: 'reply', id: entry.reply.id } as const;
    const assignment = resolveOpcExecution(state, target)?.assignment;
    const contents = entry.reply.blocks.flatMap((block) =>
      block.type === 'ASSISTANT_MSG' && block.content.trim()
        ? [{ id: block.id, content: block.content, isStreaming: block.streaming }]
        : [],
    );
    return {
      id: entry.id,
      kind: 'report',
      name: entry.reply.name,
      avatarUrl: entry.reply.avatarUrl,
      contents,
      content: contents.length === 0 ? assignment?.result?.text : undefined,
      status: describeStatus(entry.reply.status),
      target,
    };
  });
}

export function OpcAnswerWithDetails({ state }: { state: OpcRoundState }) {
  const [target, setTarget] = useState<OpcExecutionTarget>();
  const execution = target ? resolveOpcExecution(state, target) : undefined;
  const members: OpcExpertMember[] = Object.values(state.replies)
    .filter((reply): reply is OpcReply => reply?.role === 'worker')
    .map((reply) => ({ id: reply.member, name: reply.name, avatarUrl: reply.avatarUrl }));

  const activeReply = execution?.reply;
  const activeStreamingBlock = activeReply?.blocks.find(isOpcBlockStreaming);
  const conclusionBlock =
    activeReply && activeReply.status !== 'running'
      ? activeReply.blocks.find((block) => block.type === 'ASSISTANT_MSG' && block.content.trim())
      : undefined;
  const processBlocks = activeReply
    ? activeReply.blocks.filter((block) => block !== conclusionBlock)
    : [];

  return (
    <>
      <OpcAnswer
        timeline={toOpcTimeline(state)}
        timelineFooterStatus={state.completion?.status}
        timelineFooter={
          state.completion ? (
            <ChatCompletedResult
              // 图标交由 timelineFooterStatus 在时间线左侧统一展示
              message={state.completion.message}
            />
          ) : undefined
        }
        contentList={state.contentList}
        error={state.error}
        onOpenExecution={setTarget}
      />
      {execution && (
        <OpcExpertPanel
          members={members}
          memberId={activeReply?.member ?? execution.assignment?.member}
          onMemberChange={(memberId) => {
            const firstReply = Object.values(state.replies).find((r) => r?.member === memberId);
            if (firstReply) setTarget({ kind: 'reply', id: firstReply.id });
          }}
          tasks={Object.values(state.assignments)
            .filter((item): item is NonNullable<typeof item> => item?.member === (activeReply?.member ?? execution.assignment?.member))
            .map((item) => ({ id: item.id, prompt: item.prompt }))}
          taskId={execution.assignment?.id ?? target?.id}
          onTaskChange={(assignmentId) => setTarget({ kind: 'assignment', id: assignmentId })}
          status={getOpcExpertStatus(activeReply, execution.assignment, state.status === 'running') ?? describeStatus('idle')}
          headerAction={<button type="button" onClick={() => setTarget(undefined)}>关闭</button>}
          style={{ height: 480 }}
        >
          {activeReply ? (
            conclusionBlock ? (
              <TaskCompletedSplit
                title="执行过程"
                destroyInactivePanel
                process={<MessageContentList list={processBlocks} />}
                conclusion={<MessageContentList list={[conclusionBlock]} />}
              />
            ) : (
              <MessageContentList
                list={activeReply.blocks}
                streamingAssistantContentId={activeStreamingBlock?.id}
              />
            )
          ) : (
            <p>{execution.assignment?.prompt}</p>
          )}
        </OpcExpertPanel>
      )}
    </>
  );
}
```

### 历史多轮混合渲染模板

通过 `replayTaskRecords` 得到 `{ kind, rounds }` 后，历史对话列表中每一轮直接按下方式渲染（注意给外层组件传入 `key={round.chatId}`，保证切换轮次或关闭详情面板时本地状态干净重置）：

```tsx | pure
import { replayTaskRecords } from '@lz19.02/finwork-kit/chat/core-detail';
import { MessageFileList, MessageItem, UserMessage } from '@lz19.02/finwork-kit/chat/ui';

function HistoryConversation({ records }: { records: Parameters<typeof replayTaskRecords>[0] }) {
  const { rounds } = replayTaskRecords(records);
  return (
    <>
      {rounds.map((round) => (
        <div key={round.chatId}>
          <MessageItem role="user">
            <UserMessage
              content={round.question}
              skillName={round.skillName}
              files={<MessageFileList files={round.uploadFiles} />}
              metadata={round.createTime}
            />
          </MessageItem>
          <MessageItem role={round.state.kind === 'opc' ? 'opc_assistant' : 'assistant'}>
            {round.state.kind === 'opc' ? (
              <OpcAnswerWithDetails key={round.chatId} state={round.state} />
            ) : (
              <OrdinaryAnswer
                state={round.state}
                outputFiles={round.outputFiles}
                packageFile={round.outputPkgFiles[0]}
                skillFiles={round.outputSkillPkgFiles}
              />
            )}
          </MessageItem>
        </div>
      ))}
    </>
  );
}
```
