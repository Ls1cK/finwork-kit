---
title: 对接组件
description: 将实时 RoundState 与历史 ReplayedTaskRecords 完整映射到普通对话与 OPC 协作 UI 组件。
---

# 对接组件

实时流和历史回放都返回 `RoundState`。建议将它保存在对应的回答消息上，渲染时先按 `state.kind` 区分普通对话和 OPC，再读取该模式的字段。文件、反馈、请求进度由应用单独保存。

## 先分清三个状态

| 要回答的问题 | 从哪里读 | 常见误用 |
| --- | --- | --- |
| 这条消息还在等接口返回吗 | 应用记录的当前回答 ID、连接和轮询状态 | 只判断 `state.status === 'running'`，会漏掉没有 `STATUS` 帧的流 |
| 哪一段需要打字效果 | 普通回答用 `activeContentId`，OPC 要同时检查当前轮、回复和内容块 | 把整轮的加载状态传给每段历史正文 |
| 任务最终结果是什么 | `state.completion`、`state.status` 和 `state.error` | 将连接正常关闭当成任务成功，或遗漏单独到达的 `ERROR` |

例如任务 A 正在接收回答 a2，a1 已成为历史。只给 a2 传入流式 ID。若 a1 的详情请求此时才返回，写入前再次检查回答 ID，避免覆盖 a2 的快照。

## SDK 字段到组件 Props 速查

| 模式 | SDK 状态字段 | UI 组件与对应 Props |
| --- | --- | --- |
| 普通对话 | `state.contentList`、`state.activeContentId` | `<MessageContentList list={state.contentList} streamingAssistantContentId={state.activeContentId} />` |
| 普通对话 | 应用请求状态、`state.error`、`state.completion`、`state.executionUsage`、`state.suggestedQuestions` | `<AiMessage processing={...} error={...} footer={<ChatCompletedResult ... />} suggestions={<SuggestedQuestions questions={state.suggestedQuestions ?? []} ... />} />` |
| 历史文件与提问 | `round.question`、`round.uploadFiles`、`round.outputFiles`、`round.outputPkgFiles`、`round.outputSkillPkgFiles` | `UserMessage`（`files={<MessageFileList files={round.uploadFiles} />}`）+ `OutputFilesCollapse` |
| OPC 协作 | `groupOpcTimeline(state)` | 转换为 `OpcTimelineEntry[]` 传给 `<OpcAnswer timeline={...} />` |
| OPC 完成页脚 | `state.completion`、`round.outputFiles`、`state.executionUsage` | `timelineFooterStatus={state.completion?.status}` + `timelineFooter` 内放 `OutputFilesCollapse` 与省略 `status` 的 `ChatCompletedResult` |
| OPC 详情面板 | `resolveOpcExecution(state, target)`、`isOpcBlockStreaming(block)` | `OpcExpertPanel`（内放 `MessageContentList` 或完成后的 `TaskCompletedSplit`） |

---

## 普通对话适配器

下面的 `streaming` 表示当前回答仍在接收数据，`polling` 表示流结束后还在等待详情。两者都由调用方传入，历史记录默认关闭。引用按 `referenceId` 查找，文件下载通过 `onDownload` 交给应用。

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
  streaming = false,
  polling = false,
  onDownload,
  outputFiles = [],
  packageFile,
  skillFiles = [],
  conclusionId,
  onSelectQuestion,
}: {
  state: OrdinaryRoundState;
  streaming?: boolean;
  polling?: boolean;
  onDownload?: (file: TaskHistoryFile) => void;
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
      connecting={streaming && !state.contentList.length && !state.error}
      processing={polling || (streaming && state.contentList.length > 0)}
      error={state.error || (state.status === 'error' ? '执行发生异常' : undefined)}
      output={
        <OutputFilesCollapse
          outputFiles={outputFiles}
          packageFile={packageFile}
          skillFiles={skillFiles}
          onDownload={onDownload}
        />
      }
      footer={
        state.completion && (
          <ChatCompletedResult
            status={completionStatus}
            message={state.completion.message || (state.completion.status === 'cancelled' ? '已中断' : undefined)}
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
            disabled={streaming || polling}
            onSelect={onSelectQuestion}
          />
        ) : undefined
      }
    >
      <MessageContentList
        list={state.contentList}
        streamingAssistantContentId={streaming ? state.activeContentId : undefined}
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

## 从追问输入到只读回显

选择一项或输入文字提交，观察输入区如何变成已答卡片。勾选「模拟提交失败」可验证重试流程。示例只在内存中更新状态。

<code src="../examples/question-round.tsx"></code>

1. **显示问题**。收到 `ASK_USER_QUESTION` 时使用 `state.pendingQuestion` 渲染 `UserQuestionInput`。协议需要非空的 `question`，以及有效的选项或 `user_input.enabled: true`。输入组件放在当前轮的输入区，列表只负责已答回显。
2. **等待提交**。`onSubmit` 只提供 `optionId` 或 `userMessage`。应用从当前问题取 `id` 作为接口的 `chunkId`，返回请求的 Promise。提交失败时抛出错误，组件会解除提交锁并调用 `onError`。
3. **确认归属再写回**。提交成功后读取最新快照，核对任务、回答和问题 ID，再派发 [user.answer](/sdk/overview#提交追问答案)。用更新后的 `state` 替换原快照，`pendingQuestion` 清空后卸载表单。列表中的原问题块会带上 `userAnswer`，无需再追加一条用户消息。

---

## OPC 时间线与详情

先把 SDK 的分组结果转换成 `OpcTimelineEntry[]`。详情面板只保存点击目标，收到新帧后从最新快照重新定位回复。以下示例与普通回答一样，由调用方传入当前回答的 `streaming`。

- 派发时可能还没有回复，先按 `assignment.id` 显示任务。已有回复时优先关联派发项，没有派发记录的回复按 `reply.id` 单独展示。
- 同一专家可以执行多项任务。按 `member` 去重专家，按目标类型和 ID 区分任务。面板要求 `memberId`、`taskId` 都能匹配列表项。
- 仅在团长没有输出正文时，用 `state.summary` 补充团队总结。

```tsx | pure
import { useState } from 'react';
import {
  groupOpcTimeline,
  isOpcBlockStreaming,
  resolveOpcExecution,
  type OpcAssignment,
  type OpcRoundState,
} from '@lz19.02/finwork-kit/chat/core-sse';
import {
  ChatCompletedResult,
  getOpcExpertStatus,
  getOpcExecutionTarget,
  MessageContentList,
  OpcAnswer,
  OpcExpertPanel,
  TaskCompletedSplit,
  type OpcExecutionTarget,
  type OpcExpertMember,
  type OpcTimelineEntry,
} from '@lz19.02/finwork-kit/chat/ui';

export function toOpcTimeline(state: OpcRoundState, streaming: boolean): OpcTimelineEntry[] {
  const timeline = groupOpcTimeline(state).map<OpcTimelineEntry>((entry) => {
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
          status: getOpcExpertStatus(reply, task, streaming),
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
      const active = streaming && !state.completion && entry.reply.status === 'running'
        ? entry.content.find(isOpcBlockStreaming)
        : undefined;
      const isStreaming = Boolean(active);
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
        process: processBlocks.length > 0 ? <MessageContentList list={processBlocks} streamingAssistantContentId={active?.id} /> : undefined,
        conclusion: conclusion ? <MessageContentList list={[conclusion]} /> : undefined,
      };
    }

    const target = { kind: 'reply', id: entry.reply.id } as const;
    const assignment = resolveOpcExecution(state, target)?.assignment;
    const running = streaming && entry.reply.status === 'running';
    const contents = entry.reply.blocks.flatMap((block) =>
      block.type === 'ASSISTANT_MSG' && block.content.trim()
        ? [{ id: block.id, content: block.content, isStreaming: running && block.streaming }]
        : [],
    );
    return {
      id: entry.id,
      kind: 'report',
      name: entry.reply.name,
      avatarUrl: entry.reply.avatarUrl,
      contents,
      content: !running && !contents.some((item) => item.content.trim() === assignment?.result?.text.trim())
        ? assignment?.result?.text : undefined,
      status: getOpcExpertStatus(entry.reply, assignment, streaming),
      target: getOpcExecutionTarget(entry.reply.id, assignment),
    };
  });
  const hasAnswer = Object.values(state.replies).some((reply) =>
    reply?.role === 'leader' && reply.blocks.some((b) => b.type === 'ASSISTANT_MSG' && b.content.trim()),
  );
  if (!hasAnswer && state.summary?.trim()) {
    timeline.push({ id: 'summary', kind: 'leader', name: '协作总结', content: state.summary });
  }
  return timeline;
}

function taskKey(target: OpcExecutionTarget) {
  return `${target.kind}:${target.id}`;
}

export function OpcAnswerWithDetails({ state, streaming = false, output }: {
  state: OpcRoundState;
  streaming?: boolean;
  output?: React.ReactNode;
}) {
  const [target, setTarget] = useState<OpcExecutionTarget>();
  const execution = target ? resolveOpcExecution(state, target) : undefined;
  const assignments = Object.values(state.assignments).filter((a): a is OpcAssignment => !!a);
  const linked = new Set(assignments.map((a) => a.replyId));
  const members = new Map<string, OpcExpertMember>();
  const tasks = assignments.map((a) => {
    members.set(a.member, { id: a.member, name: a.member });
    const target: OpcExecutionTarget = { kind: 'assignment', id: a.id };
    return { id: taskKey(target), member: a.member, prompt: a.prompt, target };
  });
  for (const reply of Object.values(state.replies)) {
    if (reply?.role !== 'worker') continue;
    members.set(reply.member, { id: reply.member, name: reply.name, avatarUrl: reply.avatarUrl });
    if (!linked.has(reply.id)) {
      const target = getOpcExecutionTarget(reply.id);
      tasks.push({ id: taskKey(target), member: reply.member, prompt: reply.name, target });
    }
  }

  const activeReply = execution?.reply;
  const member = execution?.assignment?.member ?? activeReply?.member;
  const selected = activeReply ? getOpcExecutionTarget(activeReply.id, execution?.assignment) : target;
  const running = streaming && activeReply?.status === 'running';
  const activeStreamingBlock = running ? activeReply?.blocks.find(isOpcBlockStreaming) : undefined;
  const conclusionBlock = activeReply && !running
    ? [...activeReply.blocks].reverse().find((b) => b.type === 'ASSISTANT_MSG' && b.content.trim())
    : undefined;
  const processBlocks = activeReply
    ? activeReply.blocks.filter((block) => block !== conclusionBlock)
    : [];

  return (
    <>
      <OpcAnswer
        timeline={toOpcTimeline(state, streaming)}
        timelineFooterStatus={state.completion?.status}
        timelineFooter={
          output || state.completion ? (
            <>
              {output}
              {state.completion && (
                <ChatCompletedResult message={state.completion.message || '本轮已结束'} />
              )}
            </>
          ) : undefined
        }
        contentList={state.contentList}
        error={state.error}
        onOpenExecution={setTarget}
      />
      {execution && (
        <OpcExpertPanel
          members={[...members.values()]}
          memberId={member}
          onMemberChange={(id) => setTarget(tasks.find((task) => task.member === id)?.target)}
          tasks={tasks.filter((task) => task.member === member)}
          taskId={selected && taskKey(selected)}
          onTaskChange={(id) => setTarget(tasks.find((task) => task.id === id)?.target)}
          status={getOpcExpertStatus(activeReply, execution.assignment, streaming)}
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
            <p>{execution.assignment?.result?.text || execution.assignment?.prompt}</p>
          )}
        </OpcExpertPanel>
      )}
    </>
  );
}
```

## 渲染同一任务的多轮历史

下面复用前两段代码导出的 `OrdinaryAnswer` 和 `OpcAnswerWithDetails`。将它们放在同一文件中，或在使用前导入。一次回放只选择一种任务模式，这里保留两个渲染分支，方便多个任务共用一个页面。示例取第一份打包文件，若业务允许多个包，请自行提供选择入口。

```tsx | pure
import { replayTaskRecords } from '@lz19.02/finwork-kit/chat/core-detail';
import { MessageFileList, MessageItem, OutputFilesCollapse as HistoryFiles, UserMessage } from '@lz19.02/finwork-kit/chat/ui';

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
              <OpcAnswerWithDetails
                state={round.state}
                output={round.outputFiles.length || round.outputSkillPkgFiles.length ? (
                  <HistoryFiles
                    outputFiles={round.outputFiles}
                    skillFiles={round.outputSkillPkgFiles}
                    packageFile={round.outputPkgFiles[0]}
                  />
                ) : undefined}
              />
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
