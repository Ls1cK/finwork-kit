import { useState, type ReactNode, type Ref } from 'react';
import { CheckOutlined, DownOutlined } from '@ant-design/icons';
import { Button, Dropdown, Empty, Select } from 'antd';
import type { MessageAppearanceProps } from '../message/types';
import { OpcAvatar, OpcStatus, type OpcStatusProps } from './OpcIdentity';
import styles from './opc.module.less';

export interface OpcExpertMember {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface OpcExpertTask {
  id: string;
  prompt?: string;
}

export interface OpcExpertPanelProps extends MessageAppearanceProps {
  members: readonly OpcExpertMember[];
  memberId?: string;
  onMemberChange: (id: string) => void;
  tasks: readonly OpcExpertTask[];
  taskId?: string;
  onTaskChange: (id: string) => void;
  status?: Pick<OpcStatusProps, 'status' | 'label'>;
  headerAction?: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
  contentRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const taskNumber = (index: number) => String(index + 1).padStart(2, '0');

function normalizePrompt(prompt?: string): string | undefined {
  const normalized = prompt?.trim().replace(/\s+/g, ' ');
  return normalized || undefined;
}

function truncatePreview(text: string, maxLength = 48): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

export function OpcExpertPanel({
  members, memberId, onMemberChange, tasks, taskId, onTaskChange, status,
  headerAction, scrollRef, contentRef, children, className, style,
}: OpcExpertPanelProps) {
  const [taskMenuOpen, setTaskMenuOpen] = useState(false);
  const member = members.find(({ id }) => id === memberId);
  const taskIndex = tasks.findIndex(({ id }) => id === taskId);
  const task = taskIndex >= 0 ? tasks[taskIndex] : undefined;
  const selectedTaskNumber = taskNumber(Math.max(taskIndex, 0));
  const selectedPrompt = normalizePrompt(task?.prompt);
  const taskPickerPreview = selectedPrompt ? `，${truncatePreview(selectedPrompt)}` : '';

  return (
    <div className={`${styles.expertPanel} ${className ?? ''}`} style={style}>
      <header className={styles.panelHeader} aria-label="专家执行">
        <div className={styles.memberSelection}>
          <OpcAvatar src={member?.avatarUrl} size={28} />
          {members.length > 0 ? (
            <Select<string>
              className={styles.expertSelect}
              popupClassName={styles.expertMenu}
              aria-label="选择专家"
              bordered={false}
              dropdownMatchSelectWidth={false}
              menuItemSelectedIcon={<CheckOutlined aria-hidden="true" />}
              value={member?.id ?? null}
              onChange={onMemberChange}
              options={members.map(({ id, name }) => ({ value: id, label: name }))}
              placeholder="选择专家"
            />
          ) : <span className={styles.panelTitle}>专家执行</span>}
        </div>
        {headerAction}
      </header>
      {task && member ? (
        <>
          <div className={styles.taskBar}>
            <Dropdown
              trigger={['click']}
              placement="bottomLeft"
              getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
              overlayClassName={styles.taskMenu}
              open={taskMenuOpen}
              onOpenChange={setTaskMenuOpen}
              autoFocus
              menu={{
                selectable: true,
                selectedKeys: [task.id],
                onClick: ({ key }) => {
                  onTaskChange(key);
                  setTaskMenuOpen(false);
                },
                items: tasks.map((item, index) => {
                  const prompt = normalizePrompt(item.prompt);
                  return {
                    key: item.id,
                    label: (
                      <span className={styles.taskMenuItem}>
                        <span className={styles.taskMenuNumber}>{taskNumber(index)}</span>
                        {prompt && (
                          <span className={styles.taskMenuPreview} title={prompt}>
                            {prompt}
                          </span>
                        )}
                        {item.id === task.id && <CheckOutlined aria-hidden="true" />}
                      </span>
                    ),
                  };
                }),
              }}
            >
              <Button
                type="text"
                className={styles.taskMenuTrigger}
                aria-label={`选择任务，当前任务 ${selectedTaskNumber}${taskPickerPreview}`}
                aria-haspopup="menu"
                aria-expanded={taskMenuOpen}
              >
                <span className={styles.taskNumber}>#{selectedTaskNumber}</span>
                <span className={styles.taskMenuLabel} title={selectedPrompt}>
                  {selectedPrompt || '任务详情'}
                </span>
                <DownOutlined aria-hidden="true" />
              </Button>
            </Dropdown>
            {status && <OpcStatus {...status} />}
          </div>
          <div className={styles.scroll} ref={scrollRef}>
            <div ref={contentRef}>{children}</div>
          </div>
        </>
      ) : (
        <div className={styles.empty}>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无专家执行记录" />
        </div>
      )}
    </div>
  );
}
