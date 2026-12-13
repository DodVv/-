# 后端仓库对接映射（`https://github.com/DodVv/-.git` → `bishe` 前端）

## 1. 队友后端现状（`server-chart/`）

- **技术栈**：Node.js + Fastify + TypeScript，SQLite / PostgreSQL 双存储，已接入 DeepSeek API
- **默认地址**：`http://127.0.0.1:8787`
- **用户识别头**：`x-user-id`（字母/数字/下划线/短横线，≤64 字符，缺省为 `anonymous`）
- **健康检查**：`GET /healthz`（返回 `{ ok, repo, llm, llmReady, model, promptVersion, topics, time }`）

### 已就绪 HTTP 接口

| 模块 | 方法与路径 | 核心入参 | 核心出参 |
|---|---|---|---|
| 健康检查 | `GET /healthz` | 无 | `ok`, `repo`, `llm`, `llmReady`, `model` |
| 紫微排盘 | `POST /api/chart` | `gender`, `year`, `month`, `day`, `clockHour`, `clockMinute`, `longitude`, `save` | `chartId`, `birthInfo`, `chart`, `analysis` |
| 命盘记录 | `GET /api/charts`, `GET/DELETE /api/charts/:id` | `limit`, `offset` / `id` | 命盘列表与详情 |
| 大模型解读 | `POST /api/chart/interpret` | `chartId` 或 `chart`, `topic`（13 主题）, `targetYear`, `question`, `refresh` | `text`, `basis`, `cached`, `model` |
| 行动引导（唯物侧） | `POST /api/guide` | `context: { userId, mood, chartId }`, `userQuestion` 或 `divinationHypothesis`, `options: { mode, horizon }` | 结构化行动引导（主行动、步骤、依据等） |
| 行动引导记录与复盘 | `GET /api/guides`, `GET/DELETE /api/guide/:id`, `POST /api/guide/review` | `limit/offset`, `guideId`, `result: done/partial/not-done`, `note` | 历史列表、详情、复盘记录 |

## 2. 与前端 `js/core/apiClient.js` 对齐情况

| 前端调用 | 当前前端路径 | 队友后端现状 | 对接结论 |
|---|---|---|---|
| `checkHealth()` | `GET /api/health` | `GET /healthz` | **可直接适配**：探测 `/healthz`，兼容回退 `/api/health` |
| `analyzeStrategy()`（右掌·实事问策） | `POST /api/strategy/analyze` | `POST /api/guide`（M6.5 唯物行动引导已合入） | **可直接适配**：将 `query` 映射为 `userQuestion`，附带 `context: { userId, locale: 'zh-CN' }` |
| `divinateQimen()`（左掌·奇门观象） | `POST /api/qimen/divinate` | 当前仅实现紫微排盘 `/api/chart` + `/api/chart/interpret`；**问卦/奇门在 README 标注为 M5+ 待办** | **等待后端上传问卦模块**，或后续增加左掌「紫微/奇门」双模式切换 |

## 3. 零破坏接入建议（下一阶段）

1. **CORS / 同源托管**：`server-chart/src/app.ts` 当前未注册 `@fastify/cors`；联调时二选一：
   - 推荐：后端注册 `@fastify/static` 直接托管本前端目录（同源免跨域）；
   - 或：后端开启 `@fastify/cors` 允许 `http://127.0.0.1:4173` 与 `x-user-id` 请求头。
2. **字段适配器**：在 `js/core/apiClient.js` 中增加 `adapter: 'dodvv'` 分支，保持 Mock 兜底与现有 UI 渲染结构零改动；等队友上传 M5+ 问卦接口后直接补齐左掌映射。
