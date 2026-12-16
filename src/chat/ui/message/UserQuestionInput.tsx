import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { SendOutlined } from '@ant-design/icons';
import { useMemoizedFn } from 'ahooks';
import { Input, Radio, message, type InputRef } from 'antd';
import type { MessageAppearanceProps } from './types';
import styles from './userQuestion.module.less';

export interface UserQuestionOption {
  readonly id: string;
  readonly text: string;
}

export interface UserQuestionSubmitPayload {
  readonly optionId?: string;
  readonly userMessage?: string;
}

export interface UserQuestionItem {
  readonly question: string;
  readonly options?: readonly UserQuestionOption[];
  readonly user_input?: {
    readonly enabled?: boolean;
    readonly placeholder?: string;
  };
}

export interface UserQuestionAnswerPreviewProps extends MessageAppearanceProps {
  question: string;
  options?: readonly UserQuestionOption[];
  answer?: {
    optionId?: string;
    userMessage?: string;
  };
  sendIcon?: ReactNode;
}

export interface UserQuestionInputProps extends MessageAppearanceProps {
  question: UserQuestionItem;
  onSubmit: (answer: UserQuestionSubmitPayload) => Promise<void> | void;
  sendIcon?: ReactNode;
  onError?: (error: unknown) => void;
  enableShortcuts?: boolean;
}

export const UserQuestionAnswerPreview = memo(function UserQuestionAnswerPreview({
  question,
  options = [],
  answer,
  sendIcon,
  className,
  style,
}: UserQuestionAnswerPreviewProps) {
  const userMessage = answer?.userMessage?.trim();

  if (!answer?.optionId && !userMessage) return null;

  return (
    <section
      className={`${styles.answerPreview} ${className ?? ''}`}
      style={style}
      aria-label={question}
    >
      <div className={styles.previewQuestion}>{question}</div>
      {options.length > 0 && (
        <div className={styles.options}>
          {options.map((option) => (
            <Radio
              key={option.id}
              className={`${styles.option} ${styles.optionReadonly}`}
              checked={answer?.optionId === option.id}
              disabled
            >
              <span>{option.text}</span>
            </Radio>
          ))}
        </div>
      )}
      {userMessage && (
        <div className={styles.inputBox}>
          <Input className={styles.input} value={userMessage} disabled aria-label="补充回答" />
          <span className={styles.sendIcon} aria-hidden="true">
            {sendIcon ?? <SendOutlined className={styles.defaultSendIcon} />}
          </span>
        </div>
      )}
    </section>
  );
});

export const UserQuestionInput = memo(function UserQuestionInput({
  question,
  onSubmit,
  sendIcon,
  onError,
  enableShortcuts = true,
  className,
  style,
}: UserQuestionInputProps) {
  const inputRef = useRef<InputRef>(null);
  const submittingRef = useRef(false);
  const [input, setInput] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const options = question.options ?? [];

  const submitAnswer = useMemoizedFn(async ({ optionId, userMessage }: UserQuestionSubmitPayload) => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setSelectedOptionId(optionId);
    try {
      await onSubmit({ optionId, userMessage });
    } catch (error) {
      setSelectedOptionId(undefined);
      if (onError) onError(error);
      else message.error('回答发送失败，请重试');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  });

  const submitInput = useMemoizedFn(() => {
    const value = input.trim();
    if (!value) return;
    void submitAnswer({ userMessage: value });
  });

  useEffect(() => {
    if (!enableShortcuts) return;
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)
      ) {
        return;
      }

      if (event.key === '~' || event.key === '`') {
        if (!question.user_input?.enabled) return;
        event.preventDefault();
        inputRef.current?.focus();
        return;
      }

      const option = options[Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      void submitAnswer({ optionId: option.id });
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [enableShortcuts, options, question.user_input?.enabled, submitAnswer]);

  const shortcutTips = [
    options.length ? `按“${options.map((_, index) => index + 1).join('、')}”键选择` : '',
    question.user_input?.enabled ? '按“~”键输入' : '',
  ].filter(Boolean);
  const showHint = enableShortcuts && shortcutTips.length > 0;

  return (
    <section
      className={`${styles.container} ${className ?? ''}`}
      style={style}
      aria-label={question.question}
    >
      <div className={showHint ? styles.questionWithHint : styles.question}>{question.question}</div>
      {showHint && (
        <div className={styles.hint}>可使用快捷键快速交互（{shortcutTips.join('，')}）</div>
      )}
      {options.length > 0 && (
        <div className={styles.options}>
          {options.map((option) => (
            <Radio
              key={option.id}
              className={styles.option}
              checked={selectedOptionId === option.id}
              disabled={submitting}
              onChange={() => void submitAnswer({ optionId: option.id })}
            >
              <span>{option.text}</span>
            </Radio>
          ))}
        </div>
      )}
      {question.user_input?.enabled && (
        <div className={styles.inputBox}>
          <Input
            ref={inputRef}
            className={styles.input}
            value={input}
            disabled={submitting}
            placeholder={question.user_input.placeholder}
            onChange={(event) => setInput(event.target.value)}
            onPressEnter={submitInput}
          />
          <button
            type="button"
            aria-label="发送回答"
            disabled={!input.trim() || submitting}
            className={[styles.sendIcon, input.trim() && !submitting ? styles.active : ''].filter(Boolean).join(' ')}
            onClick={submitInput}
          >
            {sendIcon ?? <SendOutlined className={styles.defaultSendIcon} aria-hidden="true" />}
          </button>
        </div>
      )}
    </section>
  );
});
