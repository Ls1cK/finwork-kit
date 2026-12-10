import type { MessageContent } from './types';

export interface ToolExecutionDetail {
  label: string;
  value: unknown;
}

export function formatToolDetail(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') return value;
  try {
    const serialized = JSON.stringify(value, null, 2);
    if (serialized !== undefined) return serialized;
  } catch {
    // 含循环引用等不可序列化对象时回退为字符串。
  }
  return String(value);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

const failedToolStates = new Set([
  'error',
  'timeout',
  'cancelled',
  'uncompleted',
  'failed',
]);

export function isToolExecutionFailed(item: MessageContent): boolean {
  const rawState =
    typeof item.state === 'string'
      ? item.state
      : typeof item.status === 'string'
        ? item.status
        : '';
  const state = rawState.trim().toLowerCase();
  const exitCode = item.returncode ?? asRecord(item.output)?.returncode;
  const hasExitCode =
    (typeof exitCode === 'number' && Number.isFinite(exitCode)) ||
    (typeof exitCode === 'string' && /^-?\d+$/.test(exitCode.trim()));
  return (
    failedToolStates.has(state) ||
    (typeof item.error === 'string' && Boolean(item.error.trim())) ||
    (hasExitCode && Number(exitCode) !== 0)
  );
}

export function getToolOutputDetails(item: MessageContent): ToolExecutionDetail[] {
  const details: ToolExecutionDetail[] = [];
  const seen = new Set<string>();
  for (const [label, value] of [
    ['output', item.output],
    ['stdout', item.stdout],
    ['stderr', item.stderr],
    ['error', item.error],
  ] as const) {
    const formatted = formatToolDetail(value);
    if (!formatted || seen.has(formatted)) continue;
    seen.add(formatted);
    details.push({ label, value: formatted });
  }
  return details;
}
