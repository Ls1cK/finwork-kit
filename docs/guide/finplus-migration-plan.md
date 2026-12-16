---
title: FinPlus 迁移计划表
description: 基于 Store 模型方案 C 将 FinPlus 核心 Chat 能力迁移至 @lz19.02/finwork-kit 的分阶段计划、工作区隔离方案、本地接入流程与验收清单。
---

# FinPlus 迁移计划表（Store 模型方案 C）

> **设计基线**：`fin-plus/docs/FinWork UI 组件库/FinPlus迁移Store模型方案C设计记录.md`（主工作区本地设计文档）
> **最后更新**：2026-12-16（Phase 0–3 完成，已变基至 `master@9f90052d`）

---

## 1. 基线、工作区隔离与本地接入方案

| 项目 | 约定 / 状态 |
| --- | --- |
| **Kit 基线** | `@lz19.02/finwork-kit@1.0.0-beta.8`（`main@f80d493`，工作区含 4 项已完成并归档至 `openspec/specs/` 的迁移前同步变更 + 独立命令 `TOOL_RESPONSE` 修复 + 普通工具 `TOOL_CALL_END` 保持 `activeContentId` 修复） |
| **宿主主工作区** | `/Users/lq/frontend/work/cmbchina/fin-plus`（`master@9f90052d`，工作树干净，**不存放迁移代码**） |
| **宿主迁移 Worktree** | `/Users/lq/frontend/work/cmbchina/fin-plus-finwork-kit`（分支 `feature_integrate_finwork_kit`，已变基至 `master@9f90052d`，改动待提交） |
| **设计文档路径** | `fin-plus/docs/FinWork UI 组件库/FinPlus迁移Store模型方案C设计记录.md`（被 `.gitignore` 忽略，位于主工作区） |
| **架构路线** | 方案 C（保留 `Message` 宿主外壳使外围 7 模块零改动；AI/OPC 消息直接挂载原生不可变 `RoundState`；先迁基建与无耦合叶子 UI，再原子切换核心 Store/解析与核心 Chat UI） |

### 本地 `file:` 协议接入与后续切换内网镜像源

- **当前外网本地接入方式**（`fin-plus-finwork-kit/package.json`）：
  - `dependencies`: `"@lz19.02/finwork-kit": "file:../finwork-kit"`
  - 顶层 `dependenciesMeta`: `{ "@lz19.02/finwork-kit": { "injected": true } }`
  - **作用**：pnpm 8 将 `package.json` + `files: ["dist"]` 注入 `.pnpm` 虚拟存储并绑定宿主的 `react` / `react-dom` / `antd` / `@ant-design/icons` 单实例，无需向公共 registry 发包，也不会在仓库内产生 `.tgz` 产物。
- **Kit 改动后刷新宿主命令**：
  1. 在 `finwork-kit` 执行：`pnpm build:lib`（更新 `dist/`）。
  2. 在 `fin-plus-finwork-kit` 执行：`pnpm install --prefer-offline`（刷新注入副本）。
- **内网发布到镜像源后的切换步骤**：
  1. 将 `finwork-kit` 当前修改提交并发布至内网镜像源；
  2. 在 `fin-plus` 迁移分支将 `package.json` 中的 `"@lz19.02/finwork-kit"` 改为目标版本号，移除顶层 `dependenciesMeta["@lz19.02/finwork-kit"]`；
  3. 重新执行 `pnpm install` 刷新 `pnpm-lock.yaml` 并校验构建与核心测试。

---

## 2. 阶段总览

| 阶段 | 核心目标 | 状态 | 通过门槛 |
| --- | --- | --- | --- |
| **Phase 0** | 工作树隔离、本地 `file:` 注入接入、计划表建档 | **已完成** | 主仓保持干净 `master`；新 worktree `injected` 单实例校验、4 入口 `tsc --noEmit`、基线单测通过；Kit `docs:build` 通过 |
| **Phase 1** | 样式底座、5 个无耦合叶子 UI、外围对旧 OPC 工具引用迁出 | **已完成** | `chat/style.css` 预加载与 `--finwork-*` 映射完成；叶子 UI 切换无返工；`mock/sse.ts` / `mock/task.ts` / `workspaceSlice.ts` 不再引用 `opcUtils` / `opcTypes`；`tsc` / ESLint / 单测 / `pnpm build` 全绿 |
| **Phase 2** | **方案 C 核心原子切换**：Store 数据模型 / SSE / 历史回放与 9 个核心 Chat UI 同批切换 | **已完成** | 零临时双向投影层；`RoundState` 读写分离、尾帧关流、落库校验、跨轮浏览器状态与四态容错全部落地；9 个核心 UI 与核心单测全部切通并全绿 |
| **Phase 3** | 旧代码清理、评审边界补测、10 入口与全量工程验收 | **已完成** | 旧解析与重复 UI 已删净；所有评审边界回归通过；10 个挂载入口与 `tsc` / 只读 `eslint` / Chat 相关全量测试 / `vite build` 全绿 |

---

## 3. 详细任务清单

### Phase 0：环境隔离与本地 `file:` 协议接入（已完成）

| 编号 | 任务 | 状态 | 实测结果 / 备注 |
| --- | --- | --- | --- |
| **P0-1** | 确认 `finwork-kit` 构建产物最新（`pnpm build:lib`） | **已完成** | 生成 `dist/chat/{core-sse,core-detail,ui}.js`、`dist/chat-ui.css` 与 `dist/types/...` |
| **P0-2** | `fin-plus` 主工作区切回 `master`，创建同级迁移 worktree `fin-plus-finwork-kit` | **已完成** | 主工作区处于 `master@ea0f3747` 且工作树干净；新 worktree 挂载 `feature_integrate_finwork_kit` |
| **P0-3** | 在 `fin-plus-finwork-kit` 配置 `file:../finwork-kit` + `dependenciesMeta.injected` 并验证 | **已完成** | `react` / `react-dom` / `antd` / `@ant-design/icons` 全部解析为宿主同一实例；4 个公开入口 `tsc --noEmit` 通过；`chatSlice.test.ts` 38/38 通过 |
| **P0-4** | 在 `finwork-kit` 建立本迁移计划表并验证文档站点构建 | **已完成** | 已创建 `docs/guide/finplus-migration-plan.md` 并通过 `pnpm docs:build` |

### Phase 1：基建底座 + 叶子 UI + 外围引用解耦（已完成）

> 目标：在不动 `TaskDetail` / `Message` 核心模型的前提下，把可独立演进的样式、叶子组件和外围引用先行迁出，将 Phase 2 的原子切换面压到最小。

| 编号 | 任务 | 涉及范围 | 状态 | 实测结果 / 备注 |
| --- | --- | --- | --- | --- |
| **P1-1** | 打通入口样式预加载与 `--finwork-*` 变量桥接 | `src/main.tsx`（预加载 `@lz19.02/finwork-kit/chat/style.css`）、`src/index.less`（完整映射 `--finwork-*` 变量） | **已完成** | 未新建冗余 OpenSpec 目录，继续以本计划表与方案 C 设计记录追踪；`tsc` 与 `pnpm build` 通过 |
| **P1-2** | 切换 5 个不依赖 `RoundState` 的叶子 UI 组件 | `ChatErrorNotice`、`SuggestedQuestions`、`OutputFilesCollapse`（透传 `renderSkill` / `getFileActions` / `renderFileIcon` / `formatFileTime`）、`UserQuestionInput` + `UserQuestionAnswerPreview`（传入 `sendIcon`）、Chat 侧 `RandomNumAvatar` | **已完成** | 同步更新 `OutputFilesCollapse.test.tsx` 验证真实 Antd `Dropdown` / `Tooltip` 交互；受影响组件单测全部通过 |
| **P1-3** | 提前迁出非核心 Chat 对旧 `opcUtils` / `opcTypes` 的引用 | `src/services/fin-work/mock/sse.ts`（局部 `readMockSseFrames` + `MockSseFrame` 解析 `.sse` 录制文件）、`src/services/fin-work/mock/task.ts`、`src/pages/FinWork/types.ts` & `workspaceSlice.ts`（迁出 `OpcExecutionSelection`）及 `mockUserQuestion.test.ts` | **已完成** | 非 Chat 目录与 `workspaceSlice.ts` 已无 `opcUtils` / `opcTypes` 引用；7 组单测 76/76、13 文件只读 ESLint（0 error 0 warning）、`pnpm build` 全部通过 |

### Phase 2：方案 C 核心原子切换（已完成）

> 目标：Store/解析与核心协议 UI 同批切换，不引入临时双向投影胶水层；非核心共享基础件（`VirtualCodeViewer`、`ReleasePage`、`UserGuideDocViewer` 等）按范围约定暂留 `fin-plus` 仓内。

| 编号 | 任务 | 涉及范围 / 关键落地点 | 状态 | 实测结果 / 备注 |
| --- | --- | --- | --- | --- |
| **P2-1** | 切换核心数据模型与 Immer 读写分离工具 | `types.ts`（`TaskDetail.activeRoundId`、`Message.roundState?: RoundState`，移除旧派生字段）、`roundState.ts`（`assignRoundState` / `assignMessages` 等映射与辅助）、Phase 3 过渡期 `opc.ts` / `opcUtils.ts` 局部类型收敛 | **已完成** | `tsc --noEmit` 与 `eslint --max-warnings 0` 通过 |
| **P2-2** | 切换实时 SSE 归并与追问写回链路 | `sse.ts`（`computeSSEBatch` + `applySSEBatchResult`）、`chatSlice.ts`（尾帧+`input.end` 同批归并、`roundId` 守卫、`user.answer`、`updateChatError` 闭合轮次兼容）、`useAgentChat.ts`（局部 `receivedMessageCount` 与轮次绑定 `AbortController`） | **已完成** | `chatSlice.test.ts` 38/38、`useAgentChat.test.tsx` 14/14、`mockSseFlow.test.tsx` 5/5 通过 |
| **P2-3** | 切换历史回放、轮询落库校验与四态容错 | `detail.ts`（`replayTaskRecords`、跨轮顺序聚合 `vncBrowserUrl`、末轮非空 `tokenUsage`、四态互斥容错）、`chatSlice.ts`（`pollingTokenByTask`、普通/OPC 统一新 `chatId` 落库校验） | **已完成** | `opcState.test.ts` 17/17、`chatUtils.test.ts` 23/23、`reference.test.ts` 10/10 通过 |
| **P2-4** | 同批切换 9 个核心 Chat UI 至 `msg.roundState` 并修复 Kit 适配 | `AiMessage`、`MessageContentList`（透传 `onCopy={onCopyText}` / `sendIcon` / `ReferenceAnchor` / `MultiSubAgentCard`）、`ChatCompletedResult`、`StoreUserMessage`、`ChatAnswerFooter`、`OpcAnwser`（保留 `summary` 兜底）、`OpcExpertSpace`、`SubAgentSpace`、`TaskDetailRichInput`；并修复 `finwork-kit` `ordinary.ts` `TOOL_CALL_END` 保留 `activeContentId` 至 `TOOL_RESPONSE` | **已完成** | Kit 89/89 + `verify:exports` 通过；宿主 19 组受影响 Vitest（185/185）、36 文件只读 ESLint（0 error 0 warning）、`pnpm build` 均通过 |

### Phase 3：清理旧代码、补齐边界回归与全量验收（已完成）

| 编号 | 任务 | 涉及范围 / 检查项 | 状态 | 实测结果 / 备注 |
| --- | --- | --- | --- | --- |
| **P3-1** | 确认无外部依赖后删除被取代的旧文件 | 删除 Store 8 个旧文件（`ordinaryAnswer.ts`、`answerHistory.ts`、`opc.ts`、`opcTypes.ts`、`opcUtils.ts`、`answerEvents.ts`、`streamingAnswer.ts`、`reference.ts`）、UI 8 个旧文件（`ToolExecutionCard*`、`toolExecution.ts`、`OpcAvatar.tsx`、`OpcStatus.tsx`、`OpcAnwser/presentation.ts`、`OpcAnwser/index.module.less`、`UserQuestionInput/index.module.less`）与过时测试 `sseLifecycle.test.ts`；裁剪 `chat.ts` 仅保留 `getTaskUploadedCustomFiles`；迁出 `opcState` / `subagentCluster` / `reference` / `chatUtils` 对旧文件引用 | **已完成** | 全仓 grep 零残留引用（`CLEAN`），4 组迁出单测 62/62 通过 |
| **P3-2** | 补齐方案 C 评审新增回归用例 | `chatSlice.test.ts`（自然关流尾帧+`TASK_COMPLETED` 同批归并 & cancel/fail 丢弃、追问 `user.answer` 跨轮防回退）；`chatUtils.test.ts`（四态互斥容错、`vncBrowserUrl` 跨轮继承与关闭、独立命令 `TOOL_RESPONSE` 实时与历史保留）；`opcState.test.ts` & `opcExpertSpace.test.tsx`（仅含 `OPC_TEAM_SUMMARY` `leader_final` 历史判型与「协作总结」渲染）；`useAgentChat.test.tsx`（`receivedMessageCount` 跨轮隔离） | **已完成** | 5 组定向回归文件 101/101 全部通过 |
| **P3-3** | 10 个业务入口验收与工程全量检查 | 核对 10 个入口路径与静态编译无旧字段/旧引用（`Chat/index.tsx`、`SharePanel`、`ShareTaskDetail`、`SubAgentSpace`、`OpcExpertSpace`、`SkillWorkbench/CreateSkill/Step2Generate/LeftChatPanel`、`ExpertCreator`、`ExpertDetail`、`ExpertTeam/TeamCreator`、`SelectedCases/CaseDetail`）；工程检查：`tsc --noEmit`、35 文件只读 `eslint --max-warnings 0`、`pnpm test:run`、`pnpm build` | **已完成** | `tsc` 0 error、35 文件 ESLint 0 error 0 warning、`pnpm build` 44.62s 退出码 0；`pnpm test:run` 187/188 文件（1376/1377 用例）通过，唯一失败为与本次改动无关的存量异步校验时机用例 `ParamPanel/__tests__/CustomVariableTable.test.tsx:291` |

---

## 4. 待内网确认边界 & 维护日志

### 待内网环境核实项

- **OPC 普通工具迟到结果**：若内网真实 SSE 在 `OPC_AGENT_REPLY_END` 之后仍推送普通工具 `TOOL_RESPONSE`，当前 `fin-plus` 与 `finwork-kit` 均会跳过已结束回复的后续非分派帧（详情页应结合 `reply.status` 判断工具是否还在运行）。待内网真实流日志确认是否实际发生，再决定是否需要在 `finwork-kit` 中单独补齐合并规则。
- **内网切源收口**：内网发版至内部 npm 镜像后，按第 1 节步骤将 `fin-plus` 依赖从 `file:../finwork-kit` + `dependenciesMeta.injected` 切换为实际语义化版本并冻结 `pnpm-lock.yaml`。

### 变更日志

| 日期 | 阶段 | 更新摘要 |
| --- | --- | --- |
| 2026-12-11 | Phase 0 | 创建独立迁移 worktree `/Users/lq/frontend/work/cmbchina/fin-plus-finwork-kit`（主仓切回干净 `master`）；验证 `file:../finwork-kit` + `dependenciesMeta.injected` 单实例依赖与 4 入口 `tsc --noEmit` 通过；建立本计划表并通过 `pnpm docs:build` |
| 2026-12-11 | Phase 1 | 完成 `chat/style.css` 预加载与 `--finwork-*` 变量桥接、5 个无耦合叶子 UI 切换及 `mock`/`workspaceSlice` 对旧 `opcUtils`/`opcTypes` 解耦；验证 7 组单测 76/76 通过、13 文件只读 ESLint（`--max-warnings 0`）通过、`pnpm build`（`tsc && vite build`）通过 |
| 2026-12-11 | Phase 2 | 完成核心数据模型（`RoundState` / `activeRoundId`）、SSE 归并/尾帧关流/落库校验/四态容错及 9 个核心 Chat UI 切换；修复 Kit `ordinary.ts` `TOOL_CALL_END` 保持 `activeContentId` 与宿主 `MessageContentList` 透传 `onCopyText`；验证 Kit 89/89 + `verify:exports`、宿主 `tsc --noEmit`、19 组 Vitest（185/185）、36 文件只读 ESLint（`--max-warnings 0`）与 `pnpm build` 全部通过 |
| 2026-12-11 | Phase 3 | 完成 16 个旧解析/UI 文件与 `sseLifecycle.test.ts` 删除、5 组测试去旧引用与评审边界补测、`chat.ts` 裁剪；验证 grep 零残留、`tsc --noEmit`、35 文件只读 ESLint（`--max-warnings 0`）、10 入口存在性与编译检查、`pnpm build`（44.62s）通过；全量 `pnpm test:run` 187/188 文件（1376/1377）通过（仅非 Chat 的存量 `ParamPanel/__tests__/CustomVariableTable.test.tsx:291` 失败）；`finwork-kit` `pnpm docs:build` 通过 |
| 2026-12-11 | Phase 3 Review 修复 | 修复 #1（`AiMessage.tsx`、`OpcAnwser/index.tsx` 对 `roundState?.error` 增加 `isFETemporary` 门控并补充历史/实时对照单测）、#2（`useAgentChat.ts` `catch` 归一化空错信息并与 `chatSlice.ts` `updateChatError` 短路去重二次 `set()`）、#4（`CustomVariableTable.test.tsx` 等完 Antd `useDebounce` `setTimeout(..., 0)` 消除并行跑测竞态）；#3（与主仓 `master` 的 3 文件合并冲突与发版）按要求暂延后。验证：`tsc --noEmit`、7 改动文件只读 ESLint（`--max-warnings 0`）、全量 `pnpm test:run` 188/188 文件（1379/1379）全绿 |
| 2026-12-16 | 对齐最新 `master` & 文档同步 | 核对 `fin-plus` 在 `f80d493` 后的 22 个提交，确认均不涉及 `finwork-kit` 现有范围；将 `fin-plus-finwork-kit` 变基至 `master@9f90052d` 并解决 7 个重叠文件冲突（保留未提交工作树状态）；同步更新方案 C 设计记录与本计划表。验证：`tsc --noEmit` 0 error、7 个重叠文件只读 ESLint（`--max-warnings 0`）0 error 0 warning、5 组核心单测 103/103、`pnpm build`（28.08s）通过；全仓 `pnpm test:run` 199/200 文件（1478/1479 用例）通过（唯一失败项 `McpApi.test.tsx:672` 已在干净 `master@9f90052d` 单独复现，确认为 `3f7fc3ab` 引入的存量测试未同步问题） |
