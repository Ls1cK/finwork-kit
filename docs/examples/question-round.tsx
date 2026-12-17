import { useState } from 'react';
import { Button } from 'antd';
import { createRound, decodeFrame, reduceRound } from '@lz19.02/finwork-kit/chat/core-sse';
import { MessageContentList, UserQuestionInput } from '@lz19.02/finwork-kit/chat/ui';
import '@lz19.02/finwork-kit/chat/style.css';

function startRound() {
  const initial = createRound({ kind: 'ordinary', roundKey: 'chat-1' });
  const result = decodeFrame({
    type: 'ASK_USER_QUESTION',
    id: 'format',
    question: '希望以哪种形式交付？',
    options: [{ id: 'list', text: '待办清单' }, { id: 'table', text: '表格' }],
    user_input: { enabled: true, placeholder: '也可以输入其他格式' },
  });
  if (!result.ok) throw new Error(result.issue.code);
  return reduceRound(initial, [result.event]).state;
}

export default function QuestionRound() {
  const [state, setState] = useState(startRound);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [error, setError] = useState('');
  const pending = state.pendingQuestion;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <MessageContentList list={state.contentList} />
      {pending ? (
        <>
          <label>
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(event) => setSimulateFailure(event.target.checked)}
            /> 模拟提交失败
          </label>
          <UserQuestionInput
            key={pending.id}
            question={pending}
            enableShortcuts={false}
            onSubmit={async (answer) => {
              // 实际接入时，在这里等待提交接口确认，失败时抛出异常。
              if (simulateFailure) throw new Error('模拟提交失败');
              setError('');
              setState((current) => {
                if (current.roundKey !== state.roundKey || current.pendingQuestion?.id !== pending.id) {
                  return current;
                }
                return reduceRound(current, [{
                  kind: 'user.answer', sourceId: pending.id, ...answer,
                }]).state;
              });
            }}
            onError={() => setError('提交失败，请取消勾选后重试。')}
          />
          {error && <span role="alert">{error}</span>}
        </>
      ) : (
        <Button onClick={() => setState(startRound())}>重新作答</Button>
      )}
    </div>
  );
}
