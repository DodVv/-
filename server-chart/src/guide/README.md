# 行动引导模块（`src/guide/`）—— 问卜后实际建议交接手册

> **负责角色**：成员 C（问卜后实际建议与引导模块开发）
> **对接入口**：`src/app.ts` 仅通过 `guideRoutes(app, ...)` 挂载，内部所有业务、Prompt、规则兜底与校验均收敛于本目录，与排盘/占卜算法代码解耦。

## 目录分工

| 文件 | 说明 |
|---|---|
| [routes.ts](routes.ts) | 6 个 HTTP 路由与 Fastify Schema（`POST /api/guide`、`GET/DELETE /api/guide/:id`、`GET /api/guides`、`POST /api/guide/review`、`GET /api/guide/today`） |
| [types.ts](types.ts) | 请求/响应契约定义（已支持 `divinationHypothesis.branch: 'chart' \| 'divine'`，后续可直接接收六爻/六壬输出） |
| [prompt.ts](prompt.ts) | 系统约束与结构化 Prompt 模板（三栏分离、唯一主要矛盾、可观察成功判据） |
| [rule.ts](rule.ts) | 纯规则兜底生成（`mode: 'rule-only'`，无模型/断网时仍保证返回完整结构） |
| [validate.ts](validate.ts) | 18 条方法论与安全硬校验（如 `S4` 禁命理术语进客观事实、`R5` 主矛盾恰为 1 个、`R4` 可观察判据等） |
| [service.ts](service.ts) | 编排七步流程：规则预检 → 模型调用（失败重试 ≤2 次）→ 校验修正 → 降级兜底 → 落库 |

## 单独调试与测试

```powershell
cd e:\wengua\server-chart
npm run typecheck
node --import tsx --test tests/api/guide.test.ts
```

## 后续扩展点（与主线协作）

1. **接入占卜（`server-divine`）输出**：当六爻/大六壬分支上线后，在 `prompt.ts` 与 `rule.ts` 中针对 `divinationHypothesis.branch === 'divine'` 与 `structuredHint.hexagram` 优化问事转译模板。
2. **调优行动建议质量**：调整 `prompt.ts`（并同步递增 `GUIDE_PROMPT_VERSION`）与 `validate.ts` 校验规则，无需改动排盘引擎或前端路由契约。
3. **复盘闭环**：完善 `POST /api/guide/review` 与 `GET /api/guide/today` 的历史复盘权重回喂逻辑（`context.historySummary`）。
