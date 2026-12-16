---
title: FinWork Kit · 组件与 SDK
description: React 对话组件、SSE 事件归并和历史回放使用文档。
sidebar: false
toc: false
hero:
  title: FinWork Kit
  description: 构建智能体对话，组合消息、流式 Markdown 与 OPC 协作时间线。
  actions:
    - text: 开始使用
      link: /guide/getting-started
    - text: 浏览组件
      link: /reference/overview
features:
  - title: 组件
    link: /reference/overview
    description: 通过 props 与回调接入消息、文件、操作栏和任务结果。
  - title: OPC 协作对话
    link: /reference/opc
    description: 展示任务派发、团员回传和专家执行详情。
  - title: Markdown 与流式展示
    link: /reference/markdown
    description: 默认支持平滑输出、代码高亮与引用展示，也可通过 renderContent 自定义正文。
  - title: SDK
    link: /sdk/overview
    description: 归并流式事件、恢复历史轮次，并接入普通对话和 OPC 组件。
---

<section className="finwork-start">
  <h2>从这里开始</h2>
  <div className="finwork-doc-links">
    <a href="/guide/introduction"><strong>了解 FinWork Kit</strong><span>设计边界、公开入口与接入路径</span></a>
    <a href="/guide/getting-started"><strong>快速开始</strong><span>安装、依赖、主题变量与接入排查</span></a>
    <a href="/reference/overview"><strong>组件</strong><span>消息、内容、子智能体、文件、OPC 与 Markdown API</span></a>
    <a href="/sdk/overview"><strong>SDK</strong><span>SSE 实时归并、历史回放与组件适配示例</span></a>
  </div>
</section>

<aside className="finwork-release-note">
  <strong>v1.0.0-alpha.0（内测中）</strong>
  <span>支持所有工具失败结果关联与统一中文状态展示，升级 OutputFilesCollapse 可折叠文件列表、路径时间格式化及禁用菜单提示，并支持 ChatErrorNotice 与 SkillOutputCard 失败提示。</span>
</aside>
