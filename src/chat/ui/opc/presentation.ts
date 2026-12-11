import type { OpcAssignment, OpcReply } from '../../core-sse/opc';
import type { OpcStatusProps } from './OpcIdentity';
import type { OpcExecutionTarget } from './OpcRound';

export type OpcExpertStatusInputReply = Pick<OpcReply, 'status'>;

export interface OpcExpertStatusInputAssignment {
  readonly id?: string;
  readonly result?: {
    readonly state?: string;
  };
}

const REPLY_STATUS_LABELS: Record<OpcReply['status'], string> = {
  running: '执行中',
  completed: '已完成',
  cancelled: '已中断',
  error: '执行失败',
  uncompleted: '未完成',
};

export function getOpcExpertStatus(
  reply: OpcExpertStatusInputReply | undefined,
  assignment: OpcExpertStatusInputAssignment | undefined,
  isRoundStreaming: boolean,
): Pick<OpcStatusProps, 'status' | 'label'> | undefined {
  if (reply) {
    const status: OpcReply['status'] =
      reply.status === 'running' && !isRoundStreaming ? 'uncompleted' : reply.status;
    return { status, label: REPLY_STATUS_LABELS[status] };
  }
  if (assignment?.result) {
    const status: OpcReply['status'] =
      !assignment.result.state || assignment.result.state === 'success' ? 'completed' : 'error';
    return { status, label: REPLY_STATUS_LABELS[status] };
  }
  if (!isRoundStreaming) {
    return { status: 'uncompleted', label: '无结束记录' };
  }
  return undefined;
}

export function getOpcExecutionTarget(
  replyId: string,
  assignment?: Pick<OpcAssignment, 'id'>,
): OpcExecutionTarget {
  return assignment
    ? { kind: 'assignment', id: assignment.id }
    : { kind: 'reply', id: replyId };
}
