import { useState } from 'react';
import { Button, Space } from 'antd';
import { createRound, decodeFrame, reduceRound } from '@lz19.02/finwork-kit/chat/core-sse';
import { replayTaskRecords } from '@lz19.02/finwork-kit/chat/core-detail';

const frames = [
  { type: 'STATUS', status: 'started' },
  { type: 'ASSISTANT_MSG_START', id: 'm1' },
  { type: 'ASSISTANT_MSG', id: 'm1', text_delta: '已核对' },
  { type: 'ASSISTANT_MSG', id: 'm1', text_delta: ' 3 份材料' },
  { type: 'ASSISTANT_MSG_END', id: 'm1', content: '已核对 3 份材料。' },
  { type: 'TASK_COMPLETED', status: 'success', duration_seconds: 2 },
];

export default function RoundSteps() {
  const [step, setStep] = useState(0);
  const [earlyClose, setEarlyClose] = useState(false);
  const inputs = earlyClose ? frames.slice(0, -1) : frames;
  const end = inputs.length + 1;
  const closed = step === end;
  const initial = createRound({ kind: 'ordinary', roundKey: 'chat-1' });

  // 为了支持“上一步”，每次从头计算选中步骤。真实流只向上次快照追加新事件。
  let state = initial;
  for (const frame of inputs.slice(0, step)) {
    const result = decodeFrame(frame);
    if (result.ok) state = reduceRound(state, [result.event]).state;
  }
  const close = { kind: 'input.end', reason: 'closed' } as const;
  if (closed) state = reduceRound(state, [close]).state;

  const history = closed ? replayTaskRecords([{
    chatId: initial.roundKey,
    question: '核对了多少份材料？',
    answer: inputs.map((frame) => `<data>${JSON.stringify(frame)}</data>`).join(''),
  }]).rounds[0].state : undefined;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Space wrap>
        <Button disabled={!step} onClick={() => setStep(step - 1)}>上一步</Button>
        <Button type="primary" disabled={closed} onClick={() => setStep(step + 1)}>下一步</Button>
        <Button disabled={closed} onClick={() => setStep(end)}>直接收尾</Button>
        <Button onClick={() => setStep(0)}>重置</Button>
        <label>
          <input
            type="checkbox"
            checked={earlyClose}
            onChange={(event) => {
              setEarlyClose(event.target.checked);
              setStep(0);
            }}
          /> 模拟缺少 TASK_COMPLETED
        </label>
      </Space>
      <div aria-live="polite">
        <strong>第 {step} / {end} 步 · {step === 0 ? '创建轮次' : closed ? '关闭输入' : '收到一帧'}</strong>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {JSON.stringify(step === 0 ? initial : closed ? close : inputs[step - 1], null, 2)}
        </pre>
        <div>正文　{state.contentList[0]?.content || '（空）'}</div>
        <div>status　{state.status}</div>
        <div>activeContentId　{state.activeContentId ?? '无'}</div>
        <div>inputClosed　{String(Boolean(state.inputClosed))}</div>
        {history?.kind === 'ordinary' && <div>历史回放　{history.status} · {history.contentList[0]?.content}</div>}
      </div>
    </div>
  );
}
