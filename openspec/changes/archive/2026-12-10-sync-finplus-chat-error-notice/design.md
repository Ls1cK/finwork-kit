## Context

当前 `finwork-kit` 在 [Message.tsx](file:///Users/lq/frontend/work/cmbchina/finwork-kit/src/chat/ui/message/Message.tsx) 中使用 Ant Design `<Result status="error" title="任务发生错误" subTitle={error} />` 展示普通对话错误，在 [OpcRound.tsx](file:///Users/lq/frontend/work/cmbchina/finwork-kit/src/chat/ui/opc/OpcRound.tsx) 中使用裸 `<p className={styles.error} role="alert">{error}</p>` 展示 OPC 错误且在 `error` 存在时仍继续渲染 `processing`。`fin-plus`（基线 `910525f1`）已抽象出统一的 `ChatErrorNotice` 并对齐了普通与 OPC 错误呈现及进行中指示器屏蔽逻辑。由于 `finwork-kit` 的 [tokens.less](file:///Users/lq/frontend/work/cmbchina/finwork-kit/src/chat/ui/tokens.less) 使用 `var(--finwork-...)` CSS 变量且需兼容自定义 Ant Design `prefixCls`，样式与导出需遵循组件库自身约束。详细动机与边界见 `proposal.md`，行为契约见 `specs/`。

## Goals / Non-Goals

**Goals:**
- 在 `chat/ui` 新增并导出公共原语 `ChatErrorNotice`，由 `AiMessage` 与 `OpcAnswer` 内部复用以统一普通与 OPC 回答错误展示。
- 保持 `OpcAnswer` 在错误态下左对齐展示、空时间线可见、抑制 `processing` 且不破坏调用方对 `footer` 的控制。
- 使用 `prefixCls` 兼容属性选择器、静态 hex 回退 + `@supports (color: color-mix(...))` 与 RTL 镜像实现 `.chatErrorNotice` 样式，满足 `scripts/verify-exports.mjs` 的 CSS 规范校验。

**Non-Goals:**
- 不在 `chat/core-sse` / `chat/core-detail` 修改 `ERROR` 帧在流式或历史回放下的状态语义。
- 不引入传输层/Store 逻辑（如 `useAgentChat.ts` 中的 `isCurrentRound()` 或 `WORKER_*_BROWSER`）。
- 不调整 `OpcRound` 轮次分隔线或 `SuggestedQuestions` 组件自身实现。

## Decisions

### 1. `ChatErrorNotice` 公共原语与属性归一化
- **选择**：在 `src/chat/ui/message/Message.tsx` 定义并导出 `ChatErrorNotice` 与 `ChatErrorNoticeProps`（经 `src/chat/ui/message/index.ts` 与 `src/chat/ui/index.ts` 汇总导出），属性继承 `MessageAppearanceProps`：
  - `title?: ReactNode`（默认 `'回答中断'`，透传给 Ant Design `Alert` 的 `message`）；
  - `message?: ReactNode`（透传给 Ant Design `Alert` 的 `description`：当 `typeof message === 'string'` 时使用 `message.trim() || '请重试。'`；当 `message == null || message === false` 时使用 `'请重试。'`；其余 `ReactNode` 原样渲染）；
  - `icon?: ReactNode`（默认 `<CloseCircleOutlined aria-hidden="true" />`）。
- **替代方案**：仅在 `AiMessage` 和 `OpcAnswer` 内部复制 `Alert` 片段而不新增公共导出。未采用原因：宿主在单独拼装自定义页脚（如 FinPlus 的 `ChatAnswerFooter`）时需要直接消费 `ChatErrorNotice` 以复用一致视觉与文案兜底，避免重复样式实现。

### 2. `AiMessage` 与 `OpcAnswer` 的集成及错误态插槽优先级
- **选择**：
  - `AiMessage` 将 `<Result status="error" title="任务发生错误" subTitle={error} />` 替换为 `<ChatErrorNotice message={error} />` 并移除 `Result` 导入，维持既有 `error` 优先屏蔽 `processingIndicator`、`footer`、`suggestions` 的分支；
  - `OpcAnswerProps.error`（同步影响继承它的 `OpcRoundProps`）由 `string` 放宽为 `ReactNode`；`OpcAnswer` 内部将 `{error && <p className={styles.error} role="alert">{error}</p>}` 替换为 `{error && <ChatErrorNotice message={error} />}`，移除 `opc.module.less` 中已不再使用的 `.error` 规则；
  - `OpcAnswer` 的进行中插槽条件收紧为 `{!error && processing != null && <div className={styles.processingIcon}>{processing}</div>}`，而 `footer` 维持 `{footer != null && <div className={styles.footer}>{footer}</div>}` 由调用方显式控制；
  - `ChatErrorNotice` 直接作为 `.answer` 的子元素左对齐渲染，不套用 `.footer` / `.processingIcon` 的 `44px` 左侧时间线缩进，使时间线尚未产生节点即失败时错误卡片贴左展示。
- **替代方案**：在 `OpcAnswer` 出现 `error` 时同时屏蔽 `footer`，或给错误区增加 `44px` 左侧缩进。未采用原因：`OpcAnswer.footer` 承担通用尾部插槽（不仅限于推荐追问），直接吞掉会破坏需要保留尾部操作/说明的调用方；无缩进左对齐与 `fin-plus` `OpcAnwser` 对齐且避免空时间线场景视觉悬空。

### 3. `.chatErrorNotice` 的主题兼容与 `prefixCls` 安全样式
- **选择**：`src/chat/ui/tokens.less` 中的 `@error`、`@border`、`@surface`、`@text` 为 `var(--finwork-...)` CSS 变量，无法使用 Less 编译期 `mix()`。沿用 [opc.module.less](file:///Users/lq/frontend/work/cmbchina/finwork-kit/src/chat/ui/opc/opc.module.less#L185-L195) 的成熟模式，在 `src/chat/ui/message/message.module.less` 中采用：
  - `prefixCls` 兼容选择器：`:global([class$="-alert"])` / `:global([class*="-alert "])` 及其 `-alert-icon`、`-alert-message`、`-alert-description` 子选择器；
  - 静态 hex 回退色（基于 FinPlus 变量色值计算：`border-color: #edc3c3`、`background: #fff6f6`、图标底 `#ffe8e8`、图标色 `#b33f41`、标题色 `#883838`、描述色 `@secondary`）+ `@supports (color: color-mix(in srgb, red 50%, white))` 下使用 `@error` / `@border` / `@surface` / `@text` 实时 `color-mix()` 混色；
  - 布局与排印：`align-self: flex-start; align-items: flex-start; padding: 12px 16px; border-radius: 12px;`；图标容器 `32px × 32px`、`margin-right: 12px` 配合 `[dir='rtl']` 镜像；标题 `14px / 600 / 20px`；描述 `14px / 20px / white-space: pre-wrap; overflow-wrap: anywhere;`；并在 `.aiContent > * + .chatErrorNotice` 上保持 `margin-top: 8px`。
- **替代方案**：在 `tokens.less` 新增 4-5 个错误通知专用 `--finwork-*` 变量。未采用原因：沿用现有 `@error` / `@border` / `@surface` / `@text` 即可自动响应宿主主题色切换，无需扩大主题变量契约。

## Risks / Trade-offs

- **旧版 DOM 断言与选择器变化** → 将 `Result` 和 `<p role="alert">{error}</p>` 替换为 Ant Design `Alert` 后，`role="alert"` 位于外层包装元素上，且默认带「回答中断」标题与子元素描述；同步更新 `tests/message-ui.test.mjs` 中的 `OpcRound` / `OpcAnswer` 断言，并在 `proposal.md` 与文档中提示消费方升级测试选择器。
- **低版本浏览器渐变与样式脚本约束** → 不支持 `color-mix()` 的内核回退到静态语义红系 hex，需在 `verify:exports` 与 `tests/message-ui.test.mjs` 中校验产出 CSS 不包含 `.ant-btn`、`:root`、`#1890ff`、`#a30030` 等禁用字面量并保留 `color-mix()` 增强块。
