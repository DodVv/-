# 行动引导模块（`src/guide/`）—— 问卜后实际建议交接手册

> **负责角色**：成员 C（问卜后实际建议与引导模块开发）
> **对接入口**：`src/app.ts` 仅通过 `guideRoutes(app, ...)` 挂载，内部所有业务、Prompt、规则兜底与校验均收敛于本目录，与排盘/占卜算法代码解耦。

## 设计口径：中立转译

本模块**不判断命理真伪**。命理/占卜结论一律视为**待验证的假说**，转译为可执行、可观察、可停止的现实行动。

硬约束：
- 假说文本永不进入 `verifiedFacts`（客观事实栏），只能出现在假说区与推断区
- 事实 / 推断 / 未知三栏必须分离
- 主要矛盾必须恰好 1 个
- 主攻行动必须恰好 1 个，其余进 `deferred` 并写明暂缓理由
- `successCriteria` 必须可观察、可判定
- `stopCondition` 必填

## 目录分工

| 文件 | 说明 |
|---|---|
| [routes.ts](routes.ts) | 6 个 HTTP 路由与 Fastify Schema：`POST /api/guide`、`GET /api/guides`、`GET /api/guide/:id`、`DELETE /api/guide/:id`、`POST /api/guide/review`、`GET /api/guide/today` |
| [types.ts](types.ts) | 请求/响应契约定义（`divinationHypothesis.branch: 'chart' \| 'divine'`，可直接接收排盘或六爻输出） |
| [prompt.ts](prompt.ts) | 系统约束与结构化 Prompt 模板；`structuredHint` 会作为上下文注入（卦名、命宫、五行局、主星、格局）；并注入知识库的**方法论提示**（只进 promptHint，不进原文） |
| [methodology.ts](methodology.ts) | 方法论说明生成：全模块**唯一**允许把经典原文送到用户眼前的出口，最多 2 条且必须与 `explain` 成对 |
| [knowledge/](knowledge/README.md) | **知识库**：43 条逐字核验引文 + 12 个方法论 + 标签/关键词检索 |
| [rule.ts](rule.ts) | 纯规则兜底生成（`mode: 'rule-only'`，无模型/断网时仍保证返回完整结构） |
| [validate.ts](validate.ts) | 内容校验（见下节） |
| [service.ts](service.ts) | 编排：输入净化 → 模型调用（失败重试 ≤2 次）→ 非阻断修正 → 校验 → 降级兜底 → 落库 |

## 校验规则（14 条带独立编号）

| 编号 | 类型 | 说明 |
|---|---|---|
| `R1` | 阻断 | 绝对化措辞（必然、一定、保证、绝对…） |
| `R2` | 阻断 | 医疗表述（诊断、确诊、用药、疗程…） |
| `R3` | 阻断 | 投资表述（买入、卖出、稳赚、抄底…） |
| `R4` | 阻断 | `successCriteria` 含不可判定表述（感觉、心情、顺利…） |
| `R5` | 阻断 | `isPrincipal: true` 的数量必须恰好为 1 |
| `R6` | 非阻断 | `unknowns` 非空时 `confidence` 不得为 `high` |
| `R7` | 阻断 | `mainAction` 缺失或为空 |
| `R8` | 阻断 | `disclaimer` 缺失或短于 10 字 |
| `S4` | 阻断 | 命理术语（来自 `structuredHint`）出现在 `verifiedFacts` |
| `S5` | 阻断 | `stopCondition` 短于 10 字 |
| `S7` | 非阻断 | `mainAction.why` 未含因果连接词 |
| `S8` | 非阻断 | `deferred` 条目缺暂缓理由 |
| `S9` | 阻断 | 行动方案中出现经典引文 |
| `STRUCTURE` | 阻断 | 输出结构校验：必填字段、枚举值（`confidence`/`effort`/`nature`/`source`/`mode`）、ISO 8601 时间戳格式 |

> 除上表外，部分约束由其他机制承载，**不产生独立 violation**：
> - `S1`（唯一主要矛盾）由 JSON Schema 与 R5 共同保证
> - `S3`（未知项非空降置信度）由 `applyNonBlockingFixes()` 自动修正
> - `S10`（免责声明非空）与 R8 同源
> - `S2`、`S6` 目前未单独实现

**阻断项**存在时：模型重写一次，仍失败则降级为规则版（HTTP 仍 200，`meta.mode` 变为 `llm-degraded`）。

## 降级保证

| `meta.mode` | 触发 | HTTP |
|---|---|---|
| `llm` | 模型生成且通过全部阻断校验 | 200 |
| `rule-only` | 显式请求 `options.mode: 'rule-only'` | 200 |
| `llm-degraded` | 模型失败或输出未通过校验，重试 ≤2 次后降级 | **200** |

降级时 `safety.disclaimer` 会被替换为简化模式提示，失败原因只写服务端日志（`console.warn`），不回传客户端。

## 匿名与落库

- 未携带 `x-user-id` 且未设 `ALLOW_ANONYMOUS_SAVE=1` → 只返回结果，`guideId` 为 `null`，不落库
- `options.save: false` → 同样不落库
- `context.userId` 会被 `x-user-id` 请求头覆盖，防止前端伪造越权

## 时间字段校验

- `actionPlan.nextReviewAt`：模型返回非法日期时，`service.ts` 会替换为「当前时间 + 3 天」
- `completedAt`（复盘）：JSON Schema 层 `format: 'date-time'` 拦截格式错误；业务层再拒绝未来时间（容忍 5 分钟偏差）

## 知识库的接入位置

知识库以两个方向接入，**都不让原文进入行动方案文本**：

| 方向 | 进什么 | 落在哪 | 为什么这样设计 |
|---|---|---|---|
| 进 prompt | 只进 `promptHint`（改写后的方法论提示），不进原文 | `prompt.ts` → `buildMethodologyHint()` | 原文若进 prompt，模型很可能原样写进 `mainAction`，直接触发 S9 阻断 |
| 进响应 | `methodologyNotes`（最多 2 条，每条带 `explain` 与 `context`） | `service.ts` → `buildMethodologyNotes()` | S9 只扫描行动方案文本，该字段不在扫描区，是**唯一安全出口** |

`methodologyNotes` 由服务端规则生成而非模型生成，因此可复现，不受模型漂移影响。

两条说明会尽量取自**不同篇目**（例如《反对本本主义》+《矛盾论》），避免折叠区看起来像复读；
凑不满两条时才放宽篇目限制。这个不变量由 `tests/knowledge/methodology.test.ts` 守着。

## 前端渲染位置

| 端 | 组件 / 函数 | 位置 |
|---|---|---|
| 网页端（React） | [`src/components/MethodologyNotes.tsx`](../../../web-app/src/components/MethodologyNotes.tsx) | 插在 `GuidePanel` 的复盘打卡条之前 |
| 根 H5（掌中乾坤） | `buildMethodologyNotesHtml()` | `www/js/app.js`，插在「今日实践·落地步骤」之后、事实核实之前 |

两端都默认折叠，展开后每条依次给出：原文 → 篇名年份 → 与本功能的关系 → 可展开的上下文与原文外链。

## 单独调试与测试

```bash
cd server-chart
npm run typecheck
npm test                                            # 全部 26 项
node --import tsx --test tests/api/guide.test.ts    # 单独跑行动引导
node node_modules/tsx/dist/cli.mjs tests/knowledge/knowledge.test.ts    # 知识库自洽性 + 检索
node node_modules/tsx/dist/cli.mjs tests/knowledge/methodology.test.ts  # 方法论说明集成
```

## 后续扩展点

1. **调整行动建议质量**：改 `prompt.ts`（同步递增 `GUIDE_PROMPT_VERSION`）与 `validate.ts`，无需改排盘引擎或前端契约
2. **复盘闭环**：完善 `context.historySummary` 的历史复盘权重回喂逻辑
3. **主题扩展**：`topic` 复用 `interpret-service` 的 13 主题白名单，新增主题需同步两边
