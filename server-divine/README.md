# 占卜（六爻纳甲）后端服务（`server-divine/`）

> **负责角色**：成员 A（核心算法与命理后端，你们）
> **技术栈**：纯 TypeScript + `lunar-javascript` + Fastify + sqlite/PostgreSQL + DeepSeek/mock

## 已落地能力（M5 + M6）

- **六爻纳甲核心引擎**（`lib/liuyao/`）：
  - **起卦方式**：时间起卦（`method: 'time'`）+ 模拟手摇铜钱起卦（`method: 'coin'`，6/7/8/9 六次投掷）
  - **京房装卦**：完整 64 卦查询表、八宫世应定位、阳顺阴逆纳甲干支、本卦宫五行统一六亲、日干起六神、本宫纯卦借伏神
  - **历法与规则骨架**：`lunar-javascript` 精确节气月建、日辰旬空、月破/暗动/日破、动爻化进神/退神/回头生克/伏吟/反吟、敏感问题合规拦截
  - **口径说明**：[docs/断卦口径说明.md](docs/断卦口径说明.md)

- **模型 API 配置复用**：启动时若本目录未单独配置 `.env`，会自动沿用 `../server-chart/.env` 中的大模型配置（`LLM_MODE`、`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL` 等），无需重复填写密钥；端口（`8788`）与 sqlite 库路径（`data/server-divine.db`）保持独立不冲突。

## 快速开始

```powershell
cd e:\wengua\server-divine
npm install
npm run typecheck
npm test            # 2 个测试文件共 14 个用例：六爻算法回归（9 例）+ HTTP 接口回归（5 例），全绿
npm run smoke       # 冒烟脚本：走一遍时间起卦与铜钱起卦
npm run dev         # 启动服务 http://127.0.0.1:8788
```

## 对外接口一览

| 接口 | 方法 | 说明 |
|---|---|---|
| `/healthz` | `GET` | 服务状态检查（`service: 'server-divine'`） |
| `/api/divine/toss` | `POST` | 模拟一次 6 爻铜钱投掷，返回 `throws`（`[6\|7\|8\|9 x 6]`）与各爻说明 |
| `/api/divine` | `POST` | 输入 `{ datetime, question, method: 'time' \| 'coin', throws? }`，返回六爻完整卦象与规则分析 |
| `/api/divine/interpret` | `POST` | 传入 `divineId` 或 `chart`，返回结构化依据 `basis`、大模型断卦文本及可直接传给 `/api/guide` 的 `guideSeed` |
| `/api/divine/prompt` | `POST` | 调试：返回发往模型的结构化约束 Prompt |
| `/api/divines` | `GET` | 当前用户（`x-user-id`）历史问卦列表 |
| `/api/divines/:id` | `GET / DELETE` | 问卦详情与删除 |

## 输入安全与校验（v1.0.6+）

`/api/divine/interpret` 与 `/api/divine/prompt` 都接受 `divineId` 与 `chart` 两种入参，但两者的信任级别完全不同：

1. **优先 `divineId`**：只要请求带 `divineId`，服务端就从库里按「当前用户」读取已落库的卦象（`repo.getDivine(id, userId)`），**同请求里额外传入的 `chart` 会被完全忽略**。这是推荐路径——卦象由服务端生成并保存，可信。
2. **内联 `chart` 必须过完整校验**：未传 `divineId` 时，`chart` 会经过 `src/app.ts` 的 `isLiuyaoChart()` 逐层核查：
   - **骨架**：`question` 非空且 ≤200 字、`method` 为 `time`/`coin`、`lines` 与 `throws` 均为 6 项、投掷值限定 6/7/8/9；
   - **历法完整性**：`calendar.isoDatetime`、`solarText`、`lunarText`、`monthBranch`、`dayStem`、`dayBranch` 与 `fourPillars` 缺一不可；
   - **六位二进制卦码**：`benGua.code` 必须为 6 位 `0/1`，且与 `throws` 推导值（7/9 为阳 `1`，6/8 为阴 `0`）逐位一致；
   - **爻位连续性**：第 i 爻的 `position` 必须等于 `i + 1`，`rawValue` 必须与第 i 次投掷相同；
   - **阴阳 / 动爻一致性**：`yinYang` 与 `isMoving` 必须由投掷值正确推导（6 老阴动、7 少阳静、8 少阴静、9 老阳动），有 `isMoving` 就必须有 `changed`、无 `isMoving` 就不得有 `changed`，且 `ganZhi` 必须等于 `stem + branch`；
   - **动爻集合**：逐爻推导出的动爻位置，必须与 `analysis.movingPositions` 深度相等；
   - **引擎重建比对**：最后用 `castLiuyao()` 按 `calendar.isoDatetime` + `question` + `method` + `throws` 重新排盘，再与客户端提交的对象做 `isDeepStrictEqual` **深度全等比对**——历法、干支、六亲、六神、世应、伏神、变爻、规则分析等任一字段被改动都会失败。
3. **重新执行合规检查**：校验过程中会再次调用 `checkQuestionSafety()`，历史遗留或被篡改的敏感问事同样会被拦下。

失败时的响应：

| 场景 | HTTP | `error.code` |
|---|---|---|
| 内联 `chart` 结构不符、被篡改、或与引擎重建结果不一致 | `400` | `INVALID_DIVINE_CHART` |
| 问事内容命中敏感规则（投机赌博 / 医疗诊断 / 违法违规） | `400` | `QUESTION_BLOCKED` |
| `divineId` 与 `chart` 都没传 | `400` | `DIVINE_REQUIRED` |
| `divineId` 不属于当前用户或不存在 | `404` | `NOT_FOUND` |

**为什么要这样做**：`chart` 会直接决定发给大模型的 Prompt。若不做校验，客户端可以自造一个「合规问题 + 伪造卦象」的组合——既绕过了服务端的合规拦截，又能把任意文本塞进 Prompt（`question`、`lines[].stem/branch`、`analysis.highlights` 等字段都会被拼进 Prompt），造成内容风险与注入风险。因此内联 `chart` 一律按不可信输入处理，只有能与引擎重建结果完全对上的卦象才被接受；能落库拿到 `divineId` 的，优先走 `divineId`。

## 匿名访问策略

- 未携带 `x-user-id` 头（或头为空）的请求会被归为 `anonymous`，**默认不落库**：`POST /api/divine` 只返回计算结果，响应中 `divineId` 为 `null`、`saved` 为 `false`。
- 需要匿名也能保存时，设置环境变量 `ALLOW_ANONYMOUS_SAVE=1`（`src/config.ts` 中以 `=== '1'` 判定）。
- 另有 `save: false` 可显式关闭落库；`save` 缺省时视为开启，但仍受上面的匿名策略约束。
- **原因**：`x-user-id` 是历史列表（`GET /api/divines`）与详情（`GET/DELETE /api/divines/:id`）的唯一隔离依据。如果匿名请求一律以 `anonymous` 落库，所有匿名用户会共用一个账号，彼此的历史问卦将互相可见、可删除，等于取消用户隔离；同时也会让匿名流量不断污染历史库。默认不落库既保住了隔离性，也保留了「只看结果不存档」的轻量体验。

## 解读缓存与并发合并

- **缓存 fingerprint**：`divineHash`（`src/services/interpret-service.ts`）对卦象做 SHA-256，参与哈希的字段包含 `question`、`method`、`throws`、四柱 `fourPillars`、`monthBranch`、`dayStem`、`dayBranch`、`monthElement`、`dayElement`、`trendTag`、`highlights`、`benGua.code`、`bianGua.code`。也就是说**月建、日辰、月日五行、趋势标签与重点条目都已纳入**，任何一个变化都会产生新的缓存键，不会错误命中旧解读。
- 缓存 key 还会拼上模型名与 `DIVINE_PROMPT_VERSION`；设置 `INTERPRET_CACHE=0` 可整体关闭，请求带 `refresh: true` 可跳过单次缓存。
- **并发合并（singleflight）**：同一 `divineHash:model:promptVersion` 的并发生成请求在进程内被合并——后来的请求直接复用第一个请求的 `Promise`，完成后从 `inflightRequests` 中移除。这样多个用户同时问同一卦时只会调用一次大模型。
