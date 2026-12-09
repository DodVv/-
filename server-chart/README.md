# server-chart — 紫微斗数排盘服务

**M1**：把 [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) 的排盘引擎（`lib/ziwei/`）
从 Next.js 单体仓库里抽出来，做成不依赖 Next、不依赖浏览器的独立 Node 包。
**M2**：套上 HTTP 层，提供排盘、解读、历史记录接口，配 sqlite/PostgreSQL 两种存储。

- 上游提交：`f647111`
- 上游协议：MIT（见 `LICENSE.ziwei-doushu`）
- 当前版本：`0.2.0`

## 快速开始

```bash
npm install
npm test           # 24 个回归（20 引擎 + 4 接口/仓储）
npm run typecheck  # tsc --noEmit
npm run smoke      # 裸调引擎打一张盘（M1 验收脚本）
npm run demo       # 一条命令走完 排盘 → 解读 → 缓存 → 列表（自起自停）

cp .env.example .env   # 默认 mock 模型 + sqlite，无需任何外部服务
npm run dev            # http://127.0.0.1:8787 —— 浏览器打开即是调试台
```

第一次用建议从 [docs/使用指南.md](docs/使用指南.md) 开始。

```bash
curl -X POST http://127.0.0.1:8787/api/chart \
  -H 'content-type: application/json' \
  -d '{"gender":"male","year":1990,"month":6,"day":15,"clockHour":14,"clockMinute":30,"longitude":116.4}'
```

接口细节见 [docs/接口文档.md](docs/接口文档.md)，口径约定见 [docs/排盘口径说明.md](docs/排盘口径说明.md)。

## 接口一览

| 接口 | 说明 |
|---|---|
| `POST /api/chart` | 出生信息 → 命盘（真太阳时校正、闰月口径、落库） |
| `POST /api/chart/interpret` | 命盘 + 主题 → 解读（13 主题，带缓存） |
| `POST /api/chart/prompt` | 调试：只返回拼好的 prompt，不调模型 |
| `GET /api/charts` | 当前用户命盘历史 |
| `GET /api/charts/:id` | 命盘详情 |
| `DELETE /api/charts/:id` | 删除命盘 |
| `POST /api/guide` | 行动引导：命理结论/用户问题 → 三栏事实分离 + 唯一主要矛盾 + 主攻行动 |
| `GET /api/guides` | 行动引导历史列表 |
| `GET /api/guide/:id` | 行动引导详情 |
| `DELETE /api/guide/:id` | 删除行动引导记录 |
| `POST /api/guide/review` | 行动复盘（done/partial/not-done） |
| `GET /api/guide/today` | 今日待办（到期待复盘的行动） |
| `GET /healthz` | 健康检查（repo / llm / promptVersion） |

## 目录结构

```
server-chart/
├── lib/ziwei/              # 排盘引擎（从上游整目录搬运，25 个文件）
├── src/
│   ├── app.ts              # Fastify 应用（路由 + 错误处理 + schema 校验）
│   ├── server.ts           # 启动入口
│   ├── config.ts           # 环境变量（自动读取工作目录 .env）
│   ├── errors.ts
│   ├── http/debug-page.html # 浏览器调试台（GET /）
│   ├── guide/              # 行动引导模块（规则兜底 + Prompt + 校验，见 src/guide/README.md）
│   ├── repo/               # 存储：memory（测试）/ sqlite（开发）/ pg（生产）
│   └── services/
│       ├── chart-service.ts     # HTTP 输入 → 引擎（复用上游表单同一条路径）
│       ├── interpret-service.ts # prompt 构建 + 缓存 + 模型调用
│       └── llm.ts               # DeepSeek（OpenAI 兼容）/ mock
├── db/schema.sql           # PostgreSQL 表结构
├── scripts/                # 冒烟 + 回归执行器
├── tests/api/              # 接口与仓储回归
├── docs/                   # 接口文档、排盘口径说明
└── .env.example
```

## 配置

> 启动时会自动读取工作目录下的 `.env`（不覆盖已存在的环境变量）。

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` / `HOST` | `8787` / `127.0.0.1` | 监听地址 |
| `DATABASE_URL` | 空 | 配置后走 PostgreSQL；否则用 sqlite |
| `SQLITE_PATH` | `data/server-chart.db` | sqlite 路径 |
| `LLM_MODE` | `mock` | `mock` 不联网；`deepseek` 真实调用 |
| `DEEPSEEK_API_KEY` | 空 | `LLM_MODE=deepseek` 时必填 |
| `DEEPSEEK_MODEL` | `deepseek-chat` | |
| `LLM_MAX_TOKENS` / `LLM_TIMEOUT_MS` | `900` / `60000` | 成本与超时保护 |
| `INTERPRET_CACHE` | `1` | 解读缓存开关 |
| `ALLOW_ANONYMOUS_SAVE` | `0`（关闭） | 是否允许不带 `x-user-id` 的匿名请求落库；默认关闭，匿名只返回结果不保存 |

## 回归测试（24 个）

**引擎算法（20 个）**：`pan-integrity`（768 盘）、`dst-cn`（夏令时逐日金标准）、`clock-adjust`、
`chart-entry`（真太阳时 36 断言）、`form-true-solar-day`、`sizhu-lichun-boundary`、`hongluan-tianxi`、
`famous-hour-consistency`、`iztro-time-index-boundary`、`solar-date-exists`、`gender-validation`、
`natal-dual-sihua-same-palace`、`leap-policy-validation`、`neutral-naming`、`patterns-sihua-bonus`、
`patterns-dinggui`/`dingfu`/`dingpin`/`dingza`、`shier-shen`（公式部分）。

**HTTP（4 个）**：
- `tests/api/chart.test.ts` — 排盘成功/时辰不详/城市匹配/真太阳时跨日/非法输入/记录 CRUD/用户隔离
- `tests/api/interpret.test.ts` — 解读链路、缓存命中与刷新、chartId 方式、prompt 调试接口
- `tests/api/repo-sqlite.test.ts` — sqlite 跨连接持久化、缓存查询、用户隔离
- `tests/api/guide.test.ts` — 行动引导：规则版结构完整性、14 条内容校验（R1–R8、S4/S5/S7/S8/S9、STRUCTURE）的拦截能力、非阻断修正、模型输出容错、降级保证（22 条断言）

> 未迁移的 7 个前端 UI 回归（渲染 React 组件 / 读取 Next 页面源码）留在前端工程，原因见 M1 记录。

## M1 抽取时做了什么

| # | 改动 | 原因 |
|---|---|---|
| 1 | 删除 `patterns.ts`、`famous.ts` 的 `import 'server-only';` | 裸 Node 无法解析该模块 |
| 2 | `BirthFormState` 迁入 `lib/ziwei/types.ts` | 引擎原先依赖前端组件类型 |
| 3 | 3 个测试的引用改路径 | 同上 |
| 4 | 不迁移 `lib/ziwei/history.ts` | React hook，属前端本地存储 |
| 5 | `tsconfig` 加 `DOM` 类型库 | `school-config.ts` 含 localStorage 持久化（运行时已守卫） |
| 6 | 运行时依赖只留 `iztro` + `lunar-javascript` | 上游 Next/React/Tailwind 与本服务无关 |

## 已知问题 / 待办

1. **未做登录**：用 `x-user-id` 头区分用户。未携带该头的匿名请求默认**不落库**（仅返回计算结果），需显式设置 `ALLOW_ANONYMOUS_SAVE=1` 才允许匿名持久化。真实账号体系在 M3+
2. **解读非流式**：首版一次性返回；流式（SSE）列 P1
3. **无限流**：单用户日调用上限与成本统计待 M5 前后补
4. `school-config.ts` 的浏览器持久化应拆成 `school-config.browser.ts`
5. `algorithm.ts` 的 `astro.config()` 是模块加载期全局副作用，多流派并发切换需请求级隔离
6. `palaces` 数组顺序是 iztro 输出（从寅宫起），下游按 `palace.branch` 定位
7. 尚无管理端与用户体系接口

## 与上游同步

1. 重跑 24 个回归，全绿再合并
2. 重新检查是否新增 `server-only` / `@/` / `react` 依赖
3. 口径变更必须同步 `docs/排盘口径说明.md`
