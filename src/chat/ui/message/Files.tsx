import { Fragment, useState, type ReactNode } from 'react';
import {
  DownOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileOutlined,
  FolderFilled,
  MoreOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { Button, Dropdown, Tooltip, type MenuProps } from 'antd';
import { MessageActions, type MessageAction } from './Actions';
import type { MessageAppearanceProps, MessageFile } from './types';
import { useCloseOnAncestorScroll } from './useCloseOnAncestorScroll';
import styles from './message.module.less';

const DEFAULT_VISIBLE_FILE_COUNT = 3;

export interface MessageFileCardProps<T extends MessageFile = MessageFile> extends MessageAppearanceProps {
  file: T;
  title?: ReactNode;
  error?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  onPreview?: (file: T) => void;
  onDownload?: (file: T) => void;
  downloading?: boolean;
}

export function MessageFileCard<T extends MessageFile>({
  file, title, error, icon = <FileOutlined />, actions, onPreview, onDownload, downloading,
  className, style,
}: MessageFileCardProps<T>) {
  const fileActions: MessageAction[] = [];
  if (onPreview) fileActions.push({ key: 'preview', label: '预览文件', icon: <EyeOutlined />, onClick: () => onPreview(file) });
  if (onDownload) fileActions.push({ key: 'download', label: '下载文件', icon: <DownloadOutlined />, loading: downloading, onClick: () => onDownload(file) });
  return (
    <div className={`${styles.fileCard} ${className ?? ''}`} style={style}>
      <span className={styles.fileIcon}>{icon}</span>
      <div className={styles.fileContent}>
        <span className={styles.fileTitle} title={file.fileName}>{title ?? file.fileName}</span>
        {error != null && error !== false && error !== '' && (
          <div className={styles.fileError} role="status">{error}</div>
        )}
      </div>
      <MessageActions actions={fileActions}>{actions}</MessageActions>
    </div>
  );
}

function toNoExtFileName(fileName?: string): string {
  if (typeof fileName !== 'string' || !fileName) return '';
  const extensionIndex = fileName.lastIndexOf('.');
  return extensionIndex > 0 && extensionIndex < fileName.length - 1
    ? fileName.slice(0, extensionIndex)
    : fileName;
}

export type SkillOutputCardProps<T extends MessageFile = MessageFile> = MessageFileCardProps<T>;

export function SkillOutputCard<T extends MessageFile>({
  file, title, icon, className, ...props
}: SkillOutputCardProps<T>) {
  return (
    <MessageFileCard
      {...props}
      file={file}
      title={title ?? toNoExtFileName(file.fileName)}
      icon={icon ?? <FolderFilled />}
      className={[styles.skillOutputCard, className].filter(Boolean).join(' ')}
    />
  );
}

export interface MessageFileListProps<T extends MessageFile = MessageFile> extends MessageAppearanceProps {
  files: readonly T[];
  label?: string;
  getFileKey?: (file: T) => string;
  renderFile?: (file: T, index: number) => ReactNode;
  onPreview?: (file: T) => void;
}

export function MessageFileList<T extends MessageFile>({
  files, label = '上传文件', getFileKey = (file) => file.fileId ?? file.fileName,
  renderFile, onPreview, className, style,
}: MessageFileListProps<T>) {
  if (files.length === 0) return null;
  return (
    <section className={`${styles.fileList} ${className ?? ''}`} style={style} aria-label={label}>
      {files.map((file, index) => (
        <Fragment key={getFileKey(file)}>
          {renderFile ? renderFile(file, index) : <MessageFileCard file={file} onPreview={onPreview} />}
        </Fragment>
      ))}
    </section>
  );
}

export interface OutputFileAction<T extends MessageFile = MessageFile> {
  key: string;
  label: ReactNode;
  disabled?: boolean;
  disabledReason?: ReactNode;
  onClick: (file: T) => void;
}

export interface OutputFilesCollapseProps<T extends MessageFile = MessageFile> extends MessageAppearanceProps {
  outputFiles: readonly T[];
  skillFiles?: readonly T[];
  packageFile?: T;
  downloading?: boolean;
  title?: ReactNode;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  defaultVisibleCount?: number;
  getFileKey?: (file: T) => string;
  renderSkill?: (file: T, index: number) => ReactNode;
  renderFile?: (file: T, index: number) => ReactNode;
  renderFileIcon?: (file: T) => ReactNode;
  formatFileTime?: (createTime: string | undefined, file: T) => ReactNode;
  getFileActions?: (file: T) => readonly OutputFileAction<T>[] | undefined;
  onPreviewAll?: () => void;
  onPreviewFile?: (file: T) => void;
  onPreviewSkill?: (file: T) => void;
  onDownload?: (file: T) => void;
  children?: ReactNode;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatOutputFileTime(createTime?: string): string | null {
  if (!createTime) return null;
  const localMatch = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(createTime.trim());
  let parsed: Date;
  if (localMatch) {
    const year = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const day = Number(localMatch[3]);
    const hour = Number(localMatch[4]);
    const minute = Number(localMatch[5]);
    const second = Number(localMatch[6] ?? 0);
    parsed = new Date(year, month - 1, day, hour, minute, second);
    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day ||
      parsed.getHours() !== hour ||
      parsed.getMinutes() !== minute
    ) {
      return createTime;
    }
  } else {
    parsed = new Date(createTime);
    if (Number.isNaN(parsed.getTime())) return createTime;
  }
  return `${pad2(parsed.getMonth() + 1)}月${pad2(parsed.getDate())}日 ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

function formatDisplayFilePath(filePath?: string): string {
  if (!filePath) return '';
  const stripped = filePath.replace(/^\/?workspace(?=\/|$)/, '');
  return stripped === '/' ? '' : stripped;
}

function OutputFileRow<T extends MessageFile>({
  file,
  downloading,
  onPreview,
  onDownload,
  getFileActions,
  renderFileIcon,
  formatFileTime,
}: {
  file: T;
  downloading?: boolean;
  onPreview?: (file: T) => void;
  onDownload?: (file: T) => void;
  getFileActions?: (file: T) => readonly OutputFileAction<T>[] | undefined;
  renderFileIcon?: (file: T) => ReactNode;
  formatFileTime?: (createTime: string | undefined, file: T) => ReactNode;
}) {
  const { open: menuOpen, setOpen: setMenuOpen, close: closeMenu, anchorRef } =
    useCloseOnAncestorScroll<HTMLDivElement>();
  const formattedTime = formatFileTime
    ? formatFileTime(file.createTime, file)
    : formatOutputFileTime(file.createTime);
  const displayFilePath = formatDisplayFilePath(file.filePath);

  const menuItems: NonNullable<MenuProps['items']> = [];
  if (onDownload) {
    menuItems.push({
      key: 'download',
      label: '下载',
      disabled: downloading,
      onClick: (event) => {
        event.domEvent?.stopPropagation?.();
        onDownload(file);
      },
    });
  }
  for (const action of getFileActions?.(file) ?? []) {
    const isDisabled = Boolean(action.disabled || action.disabledReason);
    menuItems.push({
      key: action.key,
      label: action.disabledReason ? (
        <Tooltip title={action.disabledReason} placement="left">
          <span
            className={styles.outputFileActionLabel}
            onClick={(event) => event.stopPropagation()}
          >
            {action.label}
          </span>
        </Tooltip>
      ) : (
        action.label
      ),
      disabled: isDisabled,
      onClick: (event) => {
        event.domEvent?.stopPropagation?.();
        if (isDisabled) return;
        action.onClick(file);
      },
    });
  }

  const clickable = Boolean(onPreview);

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      className={styles.outputFileRow}
      onClick={clickable ? () => onPreview?.(file) : undefined}
      onKeyDown={
        clickable
          ? (event) => {
              if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                onPreview?.(file);
              }
            }
          : undefined
      }
    >
      <div className={styles.outputFileMain}>
        <span className={styles.outputFileIcon}>
          {renderFileIcon ? renderFileIcon(file) : <FileOutlined aria-hidden="true" />}
        </span>
        <span className={styles.outputFileName} title={file.fileName}>
          {file.fileName || '-'}
        </span>
        {displayFilePath && (
          <span className={styles.outputFilePath} title={displayFilePath}>
            {displayFilePath}
          </span>
        )}
      </div>
      {(formattedTime != null && formattedTime !== false && formattedTime !== '') || menuItems.length > 0 ? (
        <div className={styles.outputFileMeta} ref={anchorRef}>
          {formattedTime != null && formattedTime !== false && formattedTime !== '' && (
            <span className={styles.outputFileTime} title={file.createTime}>
              {formattedTime}
            </span>
          )}
          {menuItems.length > 0 && (
            <span onClick={(event) => event.stopPropagation()}>
              <Dropdown
                trigger={['click']}
                placement="bottomRight"
                open={menuOpen}
                onOpenChange={setMenuOpen}
                menu={{ items: menuItems, onClick: closeMenu }}
              >
                <Button
                  size="small"
                  type="text"
                  aria-label="更多操作"
                  icon={<MoreOutlined aria-hidden="true" />}
                  className={styles.outputFileMoreBtn}
                  onClick={(event) => event.stopPropagation()}
                />
              </Dropdown>
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function OutputFilesCollapse<T extends MessageFile>({
  outputFiles, skillFiles = [], packageFile, downloading,
  title = '本轮对话所有文件',
  expanded,
  defaultExpanded = true,
  onExpandedChange,
  defaultVisibleCount = DEFAULT_VISIBLE_FILE_COUNT,
  getFileKey = (file) => file.fileId ?? file.fileName,
  renderSkill,
  renderFile,
  renderFileIcon,
  formatFileTime,
  getFileActions,
  onPreviewAll,
  onPreviewFile,
  onPreviewSkill,
  onDownload,
  children, className, style,
}: OutputFilesCollapseProps<T>) {
  const [innerExpanded, setInnerExpanded] = useState(defaultExpanded);
  const [showAllFiles, setShowAllFiles] = useState(false);

  if (outputFiles.length === 0 && skillFiles.length === 0) return null;

  const panelExpanded = expanded ?? innerExpanded;
  const togglePanelExpanded = () => {
    const next = !panelExpanded;
    if (expanded === undefined) setInnerExpanded(next);
    onExpandedChange?.(next);
  };

  const actions: MessageAction[] = [];
  if (onPreviewAll) actions.push({ key: 'preview', label: '查看所有文件', icon: <EyeOutlined />, onClick: onPreviewAll });
  if (packageFile && onDownload) actions.push({ key: 'download', label: '下载所有文件', icon: <DownloadOutlined />, loading: downloading, onClick: () => onDownload(packageFile) });

  const hasMoreFiles = outputFiles.length > defaultVisibleCount;
  const hiddenCount = outputFiles.length - defaultVisibleCount;
  const visibleFiles =
    hasMoreFiles && !showAllFiles ? outputFiles.slice(0, defaultVisibleCount) : outputFiles;

  return (
    <div className={`${styles.outputFiles} ${className ?? ''}`} style={style}>
      {skillFiles.length > 0 && (
        <div className={styles.outputSkills}>
          {skillFiles.map((file, index) => (
            <Fragment key={getFileKey(file)}>
              {renderSkill ? renderSkill(file, index) : <SkillOutputCard file={file} onPreview={onPreviewSkill} onDownload={onDownload} downloading={downloading} />}
            </Fragment>
          ))}
        </div>
      )}
      {outputFiles.length > 0 && (
        <div className={styles.outputFilesPanel}>
          <div
            className={`${styles.outputFilesHeader} ${panelExpanded ? styles.outputFilesHeaderExpanded : ''}`}
          >
            <button
              type="button"
              className={styles.outputFilesHeaderToggle}
              aria-expanded={panelExpanded}
              onClick={togglePanelExpanded}
            >
              <span>{title}</span>
              <DownOutlined
                aria-hidden="true"
                className={`${styles.outputFilesChevron} ${!panelExpanded ? styles.outputFilesChevronCollapsed : ''}`}
              />
            </button>
            {actions.length > 0 && (
              <div className={styles.outputFilesHeaderActions}>
                <MessageActions actions={actions} />
              </div>
            )}
          </div>
          {panelExpanded && (
            <>
              <div>
                {visibleFiles.map((file, index) => (
                  <Fragment key={getFileKey(file)}>
                    {renderFile ? (
                      renderFile(file, index)
                    ) : (
                      <OutputFileRow
                        file={file}
                        downloading={downloading}
                        onPreview={onPreviewFile}
                        onDownload={onDownload}
                        getFileActions={getFileActions}
                        renderFileIcon={renderFileIcon}
                        formatFileTime={formatFileTime}
                      />
                    )}
                  </Fragment>
                ))}
              </div>
              {hasMoreFiles && (
                <button
                  type="button"
                  className={styles.outputFilesMoreToggle}
                  onClick={() => setShowAllFiles((prev) => !prev)}
                >
                  <span>{showAllFiles ? '收起文件' : `再显示 ${hiddenCount} 个文件`}</span>
                  {showAllFiles ? <UpOutlined aria-hidden="true" /> : <DownOutlined aria-hidden="true" />}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
