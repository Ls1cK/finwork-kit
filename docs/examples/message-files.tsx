import { useState } from 'react';
import { MessageFileCard, MessageFileList, OutputFilesCollapse, SkillOutputCard } from '@lz19.02/finwork-kit/chat/ui';
import type { MessageFile } from '@lz19.02/finwork-kit/chat/ui';
import '@lz19.02/finwork-kit/chat/style.css';

const files: MessageFile[] = [
  { fileId: 'minutes', fileName: '会议纪要.md', filePath: '/workspace/output/会议纪要.md', createTime: '2026-12-09 14:30:00', fileStatus: 'FINISH' },
  { fileId: 'summary', fileName: '执行摘要.pdf', filePath: '/workspace/output/执行摘要.pdf', createTime: '2026-12-09 14:32:00', fileStatus: 'FINISH' },
  { fileId: 'chart', fileName: '趋势图.png', filePath: '/workspace/assets/趋势图.png', createTime: '2026-12-09 14:33:00', fileStatus: 'FINISH' },
  { fileId: 'appendix', fileName: '参考数据.xlsx', filePath: '/workspace/output/参考数据.xlsx', createTime: '2026-12-09 14:35:00', fileStatus: 'FINISH' },
];
const attachments: MessageFile[] = [{ fileId: 'agenda', fileName: '业务协同项目会议议题、负责人、完成日期和待办事项汇总（会前资料完整版）.docx' }, files[0]];

export default function MessageFiles() {
  const [action, setAction] = useState('点击预览或下载，查看回调收到的文件。');
  const preview = (file: MessageFile) => setAction(`请求预览 ${file.fileName}`);
  const download = (file: MessageFile) => setAction(`请求下载 ${file.fileName}`);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <h3>用户附件</h3>
      <MessageFileList files={attachments} onPreview={preview} />
      <h3>产出文件</h3>
      <MessageFileCard file={files[0]} onPreview={preview} onDownload={download} />
      <SkillOutputCard file={{ fileName: '纪要生成技能.zip' }} error="同步知识库失败，请稍后重试" onPreview={preview} />
      <OutputFilesCollapse
        outputFiles={files} packageFile={{ fileName: '本轮文件.zip' }}
        skillFiles={[{ fileId: 'skill', fileName: '纪要生成技能.zip' }]}
        onPreviewSkill={preview}
        onPreviewFile={preview}
        onPreviewAll={() => setAction('请求查看本轮所有文件')}
        onDownload={download}
        getFileActions={(file) => [
          { key: 'share', label: '分享', onClick: (target) => setAction(`请求分享 ${target.fileName}`) },
          {
            key: 'syncKnowledge',
            label: '同步知识库',
            disabledReason: file.fileName.endsWith('.png') ? '不支持 .png 格式同步知识库' : undefined,
            onClick: (target) => setAction(`请求同步 ${target.fileName}`),
          },
        ]}
      />
      <h3>下载中</h3>
      <MessageFileCard file={files[0]} downloading onDownload={download} />
      <small role="status">{action}</small>
    </div>
  );
}
