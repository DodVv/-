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
npm test            # 运行六爻算法回归 + HTTP 接口回归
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
