import { useState } from 'react';
import { CodeOutlined } from '@ant-design/icons';
import {
  AssistantContent, AskUserQuestionContent, ContextCompressContent,
  MessageCollapse, MessageContentItem, MessageContentList, TaskCompletedSplit,
  ThinkContent, ToolCallMsg, ToolCallResponse, ToolExecutionCard, UserQuestionInput,
} from '@lz19.02/finwork-kit/chat/ui';
import '@lz19.02/finwork-kit/chat/style.css';

export default function MessageContents() {
  const [answer, setAnswer] = useState<{ optionId?: string; userMessage?: string }>();
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <h3>MessageContentList · 按类型分发</h3>
      <MessageContentList streamingAssistantContentId="mcp" list={[
        { id: 'think', type: 'THINK_MSG', content: '核对资料并整理重点。' },
        { id: 'mcp', type: 'TOOL_CALL', tool_call_name: 'mcp__documents__search' },
        { id: 'tool', type: 'TOOL_CALL', tool_call_name: 'BASH', state: 'completed',
          inputComplete: true, responseReceived: true, returncode: 0,
          input: { command: 'cat /workspace/meeting-notes.md' }, output: '找到 3 条相关记录。' },
        { id: 'tool-fail', type: 'TOOL_CALL', tool_call_name: 'WRITE', state: 'error',
          inputComplete: true, responseReceived: true,
          input: { file_path: '/workspace/output/report.md' }, error: 'Permission denied' },
        { id: 'agents', type: 'SUBAGENTS', subAgentRenderConfig: { subAgentList: [
          { id: 'summary-agent', description: '纪要助手', prompt: '整理会议纪要中的行动项。' },
        ] } },
        { id: 'compress', type: 'CONTEXT_COMPRESS', contextCompressStatus: 'success' },
        { id: 'question', type: 'ASK_USER_QUESTION', question: '是否保留行动项？',
          options: [{ id: 'yes', text: '保留' }], userAnswer: { optionId: 'yes' } },
        { id: 'answer', type: 'ASSISTANT_MSG', content: '**结论**：资料已齐全。' },
      ]} />
      <h3>MessageContentItem · 单条内容</h3>
      <MessageContentItem item={{ id: 'single', type: 'ASSISTANT_MSG', content: '这是一条独立内容。' }} />
      <h3>AssistantContent · 回答正文</h3>
      <AssistantContent content="已生成 **3 项待办**。" />
      <h3>ThinkContent · 思考内容</h3>
      <ThinkContent content="先提取会议中的行动项。" defaultExpanded />
      <h3>ToolExecutionCard · 工具执行卡片</h3>
      <ToolExecutionCard
        icon={<CodeOutlined />}
        label="命令执行完成"
        preview="cat /workspace/meeting-notes.md"
        details={[
          { label: 'command', value: 'cat /workspace/meeting-notes.md' },
          { label: 'output', value: '找到 3 条相关记录。' },
        ]}
      />
      <h3>ToolCallMsg · 工具调用（兼容导出）</h3>
      <ToolCallMsg label="搜索资料" detail="会议纪要" isStreaming />
      <ToolCallMsg label="搜索资料" detail="已找到 3 条相关记录" />
      <h3>ToolCallResponse · 工具结果</h3>
      <ToolCallResponse content="找到 3 条相关记录。" defaultExpanded />
      <h3>TaskCompletedSplit · 过程与结论</h3>
      <TaskCompletedSplit
        title="查看执行过程"
        defaultExpanded
        process={(
          <>
            <ThinkContent content="先提取会议中的行动项。" defaultExpanded />
            <ToolCallMsg label="搜索资料" detail="会议纪要" />
            <ToolCallResponse content="找到 3 条相关记录。" defaultExpanded />
          </>
        )}
        conclusion={<AssistantContent content="已生成 **3 项待办**。" />}
      />
      <h3>ContextCompressContent · 上下文压缩</h3>
      <ContextCompressContent status="unfinished" />
      <ContextCompressContent status="compressing" />
      <ContextCompressContent status="success" />
      <ContextCompressContent status="failed" />
      <h3>AskUserQuestionContent · 回答回显</h3>
      <AskUserQuestionContent
        question="选择交付格式"
        options={[{ id: 'markdown', text: 'Markdown' }, { id: 'word', text: 'Word' }]}
        answer={{ optionId: 'markdown', userMessage: '请保留行动项。' }}
      />
      <h3>UserQuestionInput · 交互式追问</h3>
      <UserQuestionInput
        question={{
          question: '是否附带行动项负责人？',
          options: [{ id: 'include', text: '附带负责人' }, { id: 'omit', text: '仅列事项' }],
          user_input: { enabled: true, placeholder: '或输入补充要求' },
        }}
        enableShortcuts={false}
        onSubmit={setAnswer}
      />
      {answer && (
        <AskUserQuestionContent
          question="是否附带行动项负责人？"
          options={[{ id: 'include', text: '附带负责人' }, { id: 'omit', text: '仅列事项' }]}
          answer={answer}
        />
      )}
      <h3>MessageCollapse · 折叠面板</h3>
      <MessageCollapse title="补充说明" defaultExpanded>待办已按负责人整理。</MessageCollapse>
    </div>
  );
}
