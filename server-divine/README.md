# 占卜（问卦）后端服务占位（`server-divine/`）

> **负责角色**：成员 A（核心算法与命理后端，你们）
> **状态**：M5–M6 待开发（先约定接口契约，方便前端与行动引导模块提前对接）

## 技术选型（按开发计划 v1.1）

- **运行环境**：Python 3.11+ + FastAPI + Uvicorn
- **核心算法库（MIT）**：
  - [ichingshifa](https://github.com/kentang2017/ichingshifa)：六爻大衍起卦、纳甲装卦、卦辞/爻辞
  - [kinliuren](https://github.com/kentang2017/kinliuren)：大六壬三传四课、天地盘、神煞

## 对外接口契约（供前端 `web-app` 与行动引导 `src/guide` 对接）

| 接口 | 方法 | 说明 |
|---|---|---|
| `/api/divine` | `POST` | 输入 `{ datetime, question, method: 'liuyao' \| 'liuren', castMode? }`，返回本卦、变卦、六爻装卦/四课三传结构数据 |
| `/api/divine/interpret` | `POST` | 基于规则判定结果 + DeepSeek 语言润色，返回断卦解读文本与结构化依据 |
| `/api/divines` | `GET` | 当前用户（`x-user-id`）历史问卦列表 |
| `/api/divines/:id` | `GET / DELETE` | 问卦详情与删除 |
| `/healthz` | `GET` | 健康检查 |

### 联调约定

1. **时间格式统一**：前端传入带东八区偏移的 ISO 字符串 `YYYY-MM-DDTHH:mm:ss+08:00`，服务端统一按 `Asia/Shanghai` 换算干支与时辰。
2. **与「行动引导」联动**：`/api/divine/interpret` 的解读文本可直接传入 `POST /api/guide` 的 `divinationHypothesis`：
   - `divinationHypothesis.branch = 'divine'`
   - `divinationHypothesis.statement = <断卦解读原文>`
   - `divinationHypothesis.structuredHint.hexagram = <卦名或课传摘要>`
