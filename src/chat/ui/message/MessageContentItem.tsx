import { memo, type ReactNode } from 'react';
import {
  ApiOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  EditOutlined,
  FileAddOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  FunctionOutlined,
  LineChartOutlined,
  PictureOutlined,
  ReadOutlined,
  ScanOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import { getCommandToolName } from '../../core-sse/commandTool';
import { CHAT_BLOCK_TYPE, OPC_TEAM_ASSIGN_TOOL } from '../../core-sse/constants';
import type { MessageReferenceAnchor } from '../markdown/referenceAnchors';
import {
  AssistantContent, AskUserQuestionContent, ContextCompressContent,
  ThinkContent,
} from './Content';
import { MultiSubAgentCard } from './SubAgent';
import { getToolOutputDetails, isToolExecutionFailed } from './toolExecution';
import { ToolExecutionCard } from './ToolExecutionCard';
import {
  getContentCollapseKey, getContentKey, type MessageContent, type MessageContentExpandedProps,
  type MessageTextRenderer, type SubAgent,
} from './types';

export interface MessageContentItemRenderProps<T extends MessageContent = MessageContent> extends MessageContentExpandedProps {
  item: T;
  isStreaming?: boolean;
  isAnswerStreaming?: boolean;
  isLatestContextCompress?: boolean;
  renderMarkdown?: MessageTextRenderer;
  renderContent?: MessageTextRenderer;
  renderText?: MessageTextRenderer;
  refAnchors?: MessageReferenceAnchor[];
  renderReference?: (anchor: MessageReferenceAnchor) => ReactNode;
  onCopy?: (text: string) => void | Promise<void>;
  onSubAgentSelect?: (subagent: SubAgent, item: T) => void;
  sendIcon?: ReactNode;
}

export type MessageContentRenderers<T extends MessageContent = MessageContent> = Readonly<
  Partial<Record<string, (props: MessageContentItemRenderProps<T>) => ReactNode>>
>;

export interface MessageContentItemProps<T extends MessageContent = MessageContent> extends MessageContentItemRenderProps<T> {
  /** 同名覆盖内置类型，新增键支持业务自己的内容类型，返回 null 可隐藏该类型。 */
  renderers?: MessageContentRenderers<T>;
  renderUnknown?: (props: MessageContentItemRenderProps<T>) => ReactNode;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

const TOOL_CALL_ICONS: Readonly<Record<string, typeof ToolOutlined>> = {
  EXECUTE_SHELL_COMMAND: CodeOutlined,
  BASH: CodeOutlined,
  EXECUTE_PYTHON_CODE: FunctionOutlined,
  VIEW_TEXT_FILE: FileTextOutlined,
  READ_FILE: FileTextOutlined,
  READ: FileTextOutlined,
  WRITE_TEXT_FILE: FileAddOutlined,
  WRITE: FileAddOutlined,
  INSERT_TEXT_FILE: EditOutlined,
  EDIT_FILE: EditOutlined,
  EDIT: EditOutlined,
  CMB_IMAGE_TO_TEXT: ScanOutlined,
  READ_IMAGE: ScanOutlined,
  CMB_TEXT_TO_IMAGE: PictureOutlined,
  DRAW_IMAGE: PictureOutlined,
  GET_CURRENT_TIME: ClockCircleOutlined,
  NEWS_SEARCH: ReadOutlined,
  GET_PRICE_SERIES: LineChartOutlined,
  GREP_SEARCH: SearchOutlined,
  GREP: SearchOutlined,
  GLOB_SEARCH: FileSearchOutlined,
  GLOB: FileSearchOutlined,
  SKILL: ThunderboltOutlined,
  [OPC_TEAM_ASSIGN_TOOL]: UserSwitchOutlined,
};

const TOOL_CALLING_LABEL: Readonly<Record<string, string>> = {
  EXECUTE_SHELL_COMMAND: '正在执行命令',
  BASH: '正在执行命令',
  EXECUTE_PYTHON_CODE: '正在执行代码',
  VIEW_TEXT_FILE: '正在阅读文件',
  WRITE_TEXT_FILE: '正在写入文件',
  INSERT_TEXT_FILE: '正在修改文件',
  READ: '正在阅读文件',
  WRITE: '正在写入文件',
  EDIT: '正在编辑文件',
  CMB_IMAGE_TO_TEXT: '正在理解图片',
  CMB_TEXT_TO_IMAGE: '正在生成图片',
  DRAW_IMAGE: '正在生成图片',
  READ_IMAGE: '正在阅读图片',
  GET_CURRENT_TIME: '获取当前时间',
  NEWS_SEARCH: '正在查询新闻',
  GET_PRICE_SERIES: '正在获取行情数据',
  READ_FILE: '正在阅读文件',
  EDIT_FILE: '正在编辑文件',
  GREP_SEARCH: '正在搜索内容',
  GLOB_SEARCH: '正在查找文件',
  GREP: '正在搜索内容',
  GLOB: '正在查找文件',
  SKILL: '正在加载技能',
  [OPC_TEAM_ASSIGN_TOOL]: '正在委派专家',
};

const TOOL_CALLED_LABEL: Readonly<Record<string, string>> = {
  EXECUTE_SHELL_COMMAND: '命令执行完成',
  BASH: '命令执行完成',
  EXECUTE_PYTHON_CODE: '代码执行完成',
  VIEW_TEXT_FILE: '文件阅读完成',
  WRITE_TEXT_FILE: '文件写入完成',
  INSERT_TEXT_FILE: '文件修改完成',
  READ: '文件阅读完成',
  WRITE: '文件写入完成',
  EDIT: '文件编辑完成',
  CMB_IMAGE_TO_TEXT: '图片理解完成',
  CMB_TEXT_TO_IMAGE: '图片生成完成',
  DRAW_IMAGE: '图片生成完成',
  READ_IMAGE: '图片阅读完成',
  GET_CURRENT_TIME: '获取当前时间',
  NEWS_SEARCH: '查询新闻完成',
  GET_PRICE_SERIES: '获取行情数据完成',
  READ_FILE: '文件阅读完成',
  EDIT_FILE: '文件编辑完成',
  GREP_SEARCH: '内容搜索完成',
  GLOB_SEARCH: '文件查找完成',
  GREP: '内容搜索完成',
  GLOB: '文件查找完成',
  SKILL: '技能加载完成',
  [OPC_TEAM_ASSIGN_TOOL]: '委派专家完成',
};

const TOOL_CALLED_DELTA_KEY: Readonly<Record<string, string | undefined>> = {
  EXECUTE_SHELL_COMMAND: 'command',
  BASH: 'command',
  EXECUTE_PYTHON_CODE: undefined,
  VIEW_TEXT_FILE: 'file_path',
  WRITE_TEXT_FILE: 'file_path',
  INSERT_TEXT_FILE: 'file_path',
  READ: 'file_path',
  WRITE: 'file_path',
  EDIT: 'file_path',
  CMB_IMAGE_TO_TEXT: 'image_urls',
  CMB_TEXT_TO_IMAGE: 'file_path',
  DRAW_IMAGE: 'file_path',
  READ_IMAGE: 'file_path',
  GET_CURRENT_TIME: undefined,
  GET_PRICE_SERIES: undefined,
  NEWS_SEARCH: 'query',
  READ_FILE: 'file_path',
  EDIT_FILE: 'file_path',
  GREP_SEARCH: 'pattern',
  GLOB_SEARCH: 'pattern',
  GREP: 'pattern',
  GLOB: 'pattern',
  SKILL: 'skill',
  [OPC_TEAM_ASSIGN_TOOL]: 'member',
};

function extractMcpParts(name: string): { serverName: string; toolName: string } | null {
  const prefix = 'mcp__';
  if (!name.startsWith(prefix)) return null;
  const rest = name.slice(prefix.length);
  const sepIndex = rest.indexOf('__');
  if (sepIndex <= 0 || sepIndex + 2 >= rest.length) return null;
  return { serverName: rest.slice(0, sepIndex), toolName: rest.slice(sepIndex + 2) };
}

function isStringOrStringArray(value: unknown): value is string | string[] {
  return (
    typeof value === 'string' ||
    (Array.isArray(value) && value.every((entry): entry is string => typeof entry === 'string'))
  );
}

function extractPreviewText(value: unknown): string | undefined {
  if (typeof value === 'string') return value || undefined;
  if (Array.isArray(value)) {
    const joined = value.filter((entry): entry is string => typeof entry === 'string' && entry !== '').join(', ');
    return joined || undefined;
  }
  return undefined;
}

function renderCommandExecution<T extends MessageContent>({
  item,
  isPython,
  isRunning,
  expanded,
  onExpandedChange,
  onCopy,
}: {
  item: T;
  isPython: boolean;
  isRunning: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onCopy?: (text: string) => void | Promise<void>;
}) {
  const input = item.input;
  const inputData = asRecord(input);
  const field = isPython ? 'code' : 'command';
  const inputCommand = inputData?.[field];
  const deltaCommand = item.delta?.[field];
  const fieldCommand =
    (typeof inputCommand === 'string' && inputCommand) ||
    (typeof deltaCommand === 'string' && deltaCommand) ||
    undefined;
  const failed = isToolExecutionFailed(item);
  const finished = failed || item.type === CHAT_BLOCK_TYPE.TOOL_RESPONSE || Boolean(item.responseReceived);
  const waiting = Boolean(item.inputComplete || item.inputEnded || input != null);

  let label = isPython ? '代码执行' : '命令执行';
  if (finished) label += failed ? '失败' : '完成';
  else if (isRunning) label = waiting ? '等待执行结果' : '正在输入参数';

  const otherInput =
    fieldCommand && inputData ? Object.entries(inputData).filter(([key]) => key !== field) : undefined;

  return (
    <ToolExecutionCard
      icon={isPython ? <FunctionOutlined aria-hidden="true" /> : <CodeOutlined aria-hidden="true" />}
      label={label}
      preview={isPython ? undefined : fieldCommand}
      isRunning={isRunning && !finished}
      failed={failed}
      details={[
        fieldCommand ? { label: field, value: fieldCommand } : { label: 'input', value: input },
        {
          label: 'input',
          value: otherInput && otherInput.length > 0 ? Object.fromEntries(otherInput) : undefined,
        },
        ...(finished ? getToolOutputDetails(item) : []),
      ]}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      onCopy={onCopy}
    />
  );
}

function MessageContentItemInner<T extends MessageContent>({
  renderers, renderUnknown, ...props
}: MessageContentItemProps<T>): ReactNode {
  const { item, isStreaming = false, contentExpandedMap, onContentExpandedChange } = props;
  const renderer = renderers && Object.prototype.hasOwnProperty.call(renderers, item.type)
    ? renderers[item.type] : undefined;
  if (renderer) return renderer(props);

  const collapseKey = getContentCollapseKey(item);
  const expansion = {
    expanded: contentExpandedMap?.[collapseKey],
    onExpandedChange: (expanded: boolean) => onContentExpandedChange?.(collapseKey, expanded),
  };

  switch (item.type) {
    case CHAT_BLOCK_TYPE.THINK_MSG:
      return (
        <ThinkContent
          {...expansion}
          content={item.content ?? ''}
          isStreaming={isStreaming}
          renderContent={props.renderText}
        />
      );
    case CHAT_BLOCK_TYPE.ASSISTANT_MSG:
      return (
        <AssistantContent
          content={item.content ?? ''}
          isStreaming={isStreaming}
          renderContent={props.renderContent ?? props.renderMarkdown}
          refAnchors={props.refAnchors}
          renderReference={props.renderReference}
          onCopy={props.onCopy}
        />
      );
    case CHAT_BLOCK_TYPE.TOOL_CALL:
    case CHAT_BLOCK_TYPE.TOOL_RESPONSE: {
      const command =
        getCommandToolName(item.tool_call_name) ?? getCommandToolName(item.tool_result_name);
      if (command) {
        const commandCollapseKey = getContentKey(item);
        return renderCommandExecution({
          item,
          isPython: command === 'EXECUTE_PYTHON_CODE',
          isRunning: props.isAnswerStreaming ?? isStreaming,
          expanded: onContentExpandedChange ? (contentExpandedMap?.[commandCollapseKey] ?? false) : undefined,
          onExpandedChange: onContentExpandedChange
            ? (next) => onContentExpandedChange(commandCollapseKey, next)
            : undefined,
          onCopy: props.onCopy,
        });
      }
      if (item.type !== CHAT_BLOCK_TYPE.TOOL_CALL || !item.tool_call_name) return null;

      const toolKey = item.tool_call_name.toUpperCase();
      const deltaKey = Object.prototype.hasOwnProperty.call(TOOL_CALLED_DELTA_KEY, toolKey)
        ? TOOL_CALLED_DELTA_KEY[toolKey]
        : 'file_path';
      const inputPreview = deltaKey ? asRecord(item.input)?.[deltaKey] : undefined;
      const previewSource = deltaKey
        ? (isStringOrStringArray(inputPreview) ? inputPreview : item.delta?.[deltaKey])
        : undefined;
      const rawPreview = extractPreviewText(previewSource);
      const preview =
        rawPreview && deltaKey === 'file_path'
          ? rawPreview.split(/[/\\]/).pop()
          : rawPreview;

      const mcp = extractMcpParts(item.tool_call_name);
      const ToolIcon = Object.prototype.hasOwnProperty.call(TOOL_CALL_ICONS, toolKey)
        ? TOOL_CALL_ICONS[toolKey]
        : mcp
          ? ApiOutlined
          : ToolOutlined;
      const failed = isToolExecutionFailed(item);
      const running = isStreaming && !failed && !item.responseReceived;
      const completedLabel = Object.prototype.hasOwnProperty.call(TOOL_CALLED_LABEL, toolKey)
        ? TOOL_CALLED_LABEL[toolKey]
        : undefined;
      let label = (
        running
          ? (Object.prototype.hasOwnProperty.call(TOOL_CALLING_LABEL, toolKey) ? TOOL_CALLING_LABEL[toolKey] : undefined)
          : completedLabel
      ) || item.tool_call_name;
      if (mcp) {
        const action = failed ? '调用 MCP 失败' : running ? '正在调用 MCP' : '调用 MCP 完成';
        label = `${action} : ${mcp.serverName} - ${mcp.toolName}`;
      } else if (failed) {
        label = `${completedLabel?.replace(/完成$/, '') || item.tool_call_name}失败`;
      }

      return (
        <ToolExecutionCard
          icon={<ToolIcon aria-hidden="true" />}
          label={label}
          preview={preview}
          isRunning={running}
          failed={failed}
          details={[{ label: 'input', value: item.input }, ...getToolOutputDetails(item)]}
          expanded={onContentExpandedChange ? (contentExpandedMap?.[collapseKey] ?? false) : undefined}
          onExpandedChange={onContentExpandedChange
            ? (next) => onContentExpandedChange(collapseKey, next)
            : undefined}
          onCopy={props.onCopy}
        />
      );
    }
    case CHAT_BLOCK_TYPE.SUBAGENTS:
      return (
        <MultiSubAgentCard
          {...expansion}
          subagents={item.subAgentRenderConfig?.subAgentList ?? []}
          onSelect={props.onSubAgentSelect
            ? (agent) => props.onSubAgentSelect?.(agent, item)
            : undefined}
        />
      );
    case CHAT_BLOCK_TYPE.CONTEXT_COMPRESS:
      return (
        <ContextCompressContent
          status={item.contextCompressStatus === 'success' || item.contextCompressStatus === 'failed'
            ? item.contextCompressStatus
            : props.isAnswerStreaming && props.isLatestContextCompress ? 'compressing' : 'unfinished'}
        />
      );
    case CHAT_BLOCK_TYPE.ASK_USER_QUESTION:
      return (
        <AskUserQuestionContent
          question={item.question || '用户提问回答'}
          options={item.options}
          answer={item.userAnswer}
          sendIcon={props.sendIcon}
        />
      );
    default:
      return renderUnknown?.(props) ?? null;
  }
}

export const MessageContentItem = memo(MessageContentItemInner) as typeof MessageContentItemInner;
