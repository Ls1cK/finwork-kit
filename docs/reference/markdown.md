---
title: Markdown 与引用
description: 完整与流式 Markdown、流式纯文本、可折叠高亮代码块、引用来源卡片及 8 个文本处理辅助函数。
---

# Markdown 与引用

本页包含面向不同渲染场景的 Markdown / 代码组件、引用角标弹窗组件，以及全套引用解析和流式文本预处理纯函数（全部从 `@lz19.02/finwork-kit/chat/ui` 导出）。

<code src="../examples/markdown.tsx"></code>

## 组件选型指南

| 组件 | 适用场景 | 核心特性 |
| --- | --- | --- |
| `MarkdownViewer` | 完整静态 Markdown 文档或知识库预览 | 默认剥离开头 YAML front matter（可通过 `onMeta` 读出），默认显示图片，禁用原始 HTML，支持表格/引用块/代码高亮 |
| `StreamingMarkdownRenderer` | 对话中正在累积或已结束的 AI 回答正文 | 平滑打字机输出、自动修补未闭合 Markdown 语法、保护 `**mcp__tool**` 下划线、默认隐藏图片且保留 `---` 开头正文、支持引用替换 |
| `StreamingTextRenderer` | 思考过程等纯文本流式输出 | 平滑逐帧追赶文本，流式期间末尾显示闪烁光标 |
| `MarkdownCodeBlock` | 带折叠头部、复制按钮和语言标题的代码块 | 支持受控/非受控折叠、`collapseKey` 重置状态、自定义复制回调 |
| `CodeViewer` | 只读代码行级缓存渲染器 | 4000 行缓存、节流分块异步语法高亮、大文本/超长行安全回退 |
| `ReferenceAnchor` | 文内引用角标 + 悬浮多条来源卡片 | 自动拦截 `javascript:` 链接、支持多来源左右翻页、空来源自动隐藏 |

> **关键约定**：传给 `StreamingMarkdownRenderer` 和 `StreamingTextRenderer` 的 `content` **必须是截至目前的累计完整文本**，而非单个增量碎片（`text_delta`）。

## 接入引用来源

在智能体输出中，模型常用 `[来源](#ref:ID)` 格式标明依据。将其渲染为可点击查看的角标卡片只需三步：

1. **计算引用编号**：
   - 使用 `MessageContentList` 时，列表会自动调用 `buildRefAnchorsByContentId(list)` 按整轮回答顺序计算编号并注入每一条 `ASSISTANT_MSG`。
   - 直接使用 `StreamingMarkdownRenderer` 时，自行调用 `buildRefAnchorsByContentId(list)` 并将当前条目的编号数组传入 `refAnchors`。
2. **自定义角标组件**：向 `renderReference(anchor)` 传入函数，按 `anchor.referenceId` 到来源字典查找条目并返回 `<ReferenceAnchor />`；未匹配到来源时返回 `null`。
3. **内置容错规则**：引用正则自动兼容左括号 `(（【[` 与右括号 `)）]】` 组合、兼容 `#ref:` / `#ref=` / `#ref：` 分隔符及末尾多输出一个右括号的场景，并自动跳过行内代码与代码围栏内的字面例句（例如 `` `[来源](#ref:literal)` `` 不会被误编号）。

```tsx | pure
import {
  buildRefAnchorsByContentId,
  ReferenceAnchor,
  StreamingMarkdownRenderer,
} from '@lz19.02/finwork-kit/chat/ui';

const anchorsById = buildRefAnchorsByContentId(contentList);

<StreamingMarkdownRenderer
  content={item.content ?? ''}
  isStreaming={isStreaming}
  refAnchors={anchorsById[item.msg_content_id || item.id]}
  renderReference={(anchor) => {
    const source = referenceMap.get(anchor.referenceId);
    if (!source) return null;
    return <ReferenceAnchor anchor={anchor} title={source.title} contents={source.items} />;
  }}
/>
```

## 组件 API

### MarkdownViewer

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | 必填 | Markdown 原文 |
| onCopy | `(text: string) => void \| Promise<void>` | — | 接管围栏代码块复制回调 |
| overrides | `MarkdownToJSX.Options['overrides']` | — | 自定义 HTML/Markdown 标签组件，与内置安全覆盖合并（同名覆盖内置） |
| options | `Omit<MarkdownToJSX.Options, 'overrides' \| 'disableParsingRawHTML'>` | `{}` | 透传给 `markdown-to-jsx`；出于 XSS 安全考虑，原始 HTML 解析固定禁用 |
| onMeta | `(meta: Record<string, unknown>) => void` | — | 当开头解析出非空 YAML front matter 时触发回调 |
| showImage | `boolean` | `true` | 为 `false` 时隐藏图片（`![]()` 渲染为空） |
| extraPreprocess | `(content: string) => string` | — | 在内置 `preprocessMarkdown` 之前执行的自定义预处理 |
| docMarkdown | `boolean` | `false` | 开启紧凑/文档型排版样式 |
| skipFrontMatter | `boolean` | `false` | 跳过开头 YAML front matter 剥离（保留 `---` 分割线及首行配置示例） |

### StreamingMarkdownRenderer

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | 必填 | 当前累计的完整 Markdown 文本 |
| isStreaming | `boolean` | `false` | 是否正在流式输出 |
| refAnchors | `MessageReferenceAnchor[]` | — | 当前条目的引用编号列表 |
| renderReference | `(anchor: MessageReferenceAnchor) => ReactNode` | — | 将已替换编号的 `#ref:` 链接转为自定义节点 |
| onCopy | `(text: string) => void \| Promise<void>` | — | 接管围栏代码块复制动作 |
| overrides | `MarkdownToJSX.Options['overrides']` | — | 自定义标签渲染；若自行覆盖 `a` 标签会接管内置引用链接识别 |

> 内部行为提示：流式阶段若尚未出现强 Markdown 语法（围栏、标题、粗体、列表、链接、引用块）且无 `refAnchors`，会走纯文本快速路径以降低解析开销；默认隐藏图片且跳过 front matter 剥离。

### StreamingTextRenderer

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | 必填 | 当前累计的完整纯文本 |
| isStreaming | `boolean` | `false` | 为 `true` 时使用平滑输出并在末尾附闪烁光标 |

### MarkdownCodeBlock

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| code | `string` | 必填 | 原始代码字符串 |
| language | `string` | 必填 | 高亮语言名（如 `'ts'`、`'python'`、`'bash'`） |
| title | `ReactNode` | `language` | 折叠头展示标题 |
| defaultExpanded | `boolean` | `true` | 非受控初始展开状态（代码块默认展开，需要默认收起请设为 `false`） |
| expanded | `boolean` | — | 受控展开状态；传入后需在 `onExpandedChange` 中更新 |
| collapseKey | `string` | `'code'` | 内部折叠 panel key；在同一挂载点切换代码片段且需重置非受控折叠态时更新该值 |
| onExpandedChange | `(expanded: boolean) => void` | — | 折叠状态切换回调 |
| renderContent | `(code: string) => ReactNode` | — | 自定义代码正文展示（替换内置 `CodeViewer`） |
| onCopy | `(text: string) => void \| Promise<void>` | 剪贴板写入与回退提示 | 接管右上角复制按钮行为（点击不改变当前折叠态） |
| className / style | `string / CSSProperties` | — | 外层容器样式 |

### CodeViewer

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| content | `string` | — | 代码文本（优先于 `children`） |
| language | `string` | — | 语言名（优先于 `className` 推导） |
| children | `string` | `''` | 当省略 `content` 时的代码正文（便于 `markdown-to-jsx` 直接注入） |
| className | `string` | — | 自动识别 `lang-*` 语言类；无匹配时回退 `'plaintext'` |

### ReferenceAnchor

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| anchor | `MessageReferenceAnchor` | 必填 | `{ referenceId: string; idx: number }`，`idx` 作为圆形角标数字显示 |
| title | `string` | 必填 | 来源弹层顶部标题（如工具名称或「参考资料」） |
| contents | `readonly ReferenceDisplayItem[]` | 必填 | 来源明细数组；**为空时组件不渲染任何节点**，大于 1 条时底部出现翻页控制 |

#### ReferenceDisplayItem

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| title | `string` | 否 | 单条来源标题 |
| content | `string` | 否 | 摘要或正文片段 |
| url | `string` | 否 | 原文跳转链接（自动拦截 `javascript:` 协议） |
| source | `string` | 否 | 来源平台或站点名称 |
| publishedAt | `string` | 否 | 发布时间文本 |

## 引用辅助函数

以下函数均从 `@lz19.02/finwork-kit/chat/ui` 导出。下方可运行示例展示了引用辅助与预处理函数在真实输入下的返回结果。

<code src="../examples/markdown-helpers.tsx"></code>

`ReferenceContent` 结构为 `{ id?: string; msg_content_id?: string; type?: string; content?: string }`，`MessageReferenceAnchor` 结构为 `{ referenceId: string; idx: number }`。

| 函数 | 签名 | 返回值与核心规则 |
| --- | --- | --- |
| `extractRefIdsFromText` | `(text: string) => string[]` | 按正文出现顺序提取引用 ID（全角 `：` 自动转为半角 `:`），自动跳过围栏代码块与行内反引号代码；非字符串或空串返回 `[]`。 |
| `buildRoundRefAnchors` | `(contentList: readonly ReferenceContent[] \| undefined) => MessageReferenceAnchor[]` | 仅统计 `type === 'ASSISTANT_MSG'` 的条目，按整轮首次出现顺序从 `1` 连续编号；**同一 `referenceId` 出现多次会分配不同的递增 `idx`**。 |
| `buildRefAnchorsByContentId` | `(contentList: readonly ReferenceContent[] \| undefined) => Record<string, MessageReferenceAnchor[]>` | 按条目的 `msg_content_id \|\| id` 聚合各块自己的引用列表，但 **编号 `idx` 跨内容块全局连续递增**。 |
| `replaceRefAnchorsWithIdx` | `(text: string, anchors: MessageReferenceAnchor[]) => string` | 按出现顺序把非代码文本中的 `[来源](#ref:ID)` 替换为标准 `[idx](#ref:ID)`（自动收拢不规范括号/等号/全角冒号及末尾多余右括号）；若 `anchors` 长度不足则保留原标记。 |

## Markdown 预处理辅助函数

`MarkdownViewer` 与 `StreamingMarkdownRenderer` 默认已内置对应调用，仅在需要自定义渲染管线或脱离组件处理文本时手动调用，避免重复调用（部分规则设计为幂等但无需多跑一遍）。

| 函数 | 签名 | 职责与边界行为 |
| --- | --- | --- |
| `extractFrontMatter` | `(rawContent: string) => FrontMatterResult` | 检查文本是否以 `---\n`（或 `\r\n`）开头：匹配完整头部块时剥离该块并解析 YAML 为 `{ meta, content }`；YAML 解析失败时 `meta` 为 `{}` 但仍剥离头部块；无完整头部块时原样返回 `{ meta: {}, content: rawContent }`。 |
| `preprocessMarkdown` | `(rawContent: string) => string` | 自动闭合末尾未收尾的代码围栏（含引用块内嵌围栏 `` > ``` ``），并剥离尾部残缺链接/图片/行内代码/HTML 标签片段，防止流式末尾闪烁或解析崩溃。 |
| `preprocessStreamingExtra` | `(rawContent: string) => string` | 处理流式特殊片段：补齐未闭合 `[来源](#ref:ID` 末尾括号、转义未完成残缺引用避免闪跳、对粗体 `**mcp__...**` 中的双下划线做 `\\_\\_` 转义防止下划线被误判为斜体。 |
| `preprocessStreamingMarkdown` | `(rawContent: string) => string` | 组合函数：先执行 `preprocessStreamingExtra`，再执行 `preprocessMarkdown`。 |
