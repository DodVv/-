# 每日一算 —— 双端命理应用（毕业设计）

传统术数文化科普与算法演示工具：**网页端（网页版排盘 + Web 管理后台）+ 安卓端（Android）**。
完整需求、三人分工与里程碑见 [开发计划.md](开发计划.md)，各模块接手与协作规范见 [docs/交接与协作指南.md](docs/交接与协作指南.md)。

## 项目结构（按三人职责清晰划分）

| 路径 | 归属 / 说明 | 状态 |
|---|---|---|
| [server-chart/](server-chart/README.md) | **排盘后端（成员 A）**：紫微斗数引擎、规则格局、流年/提问大模型解读、sqlite/PostgreSQL 双存储 | ✅ M1–M3 完成（24/24 回归全绿，DeepSeek 实测通过） |
| [server-chart/src/guide/](server-chart/src/guide/README.md) | **问卜后实际建议模块（成员 C）**：行动引导分支（三栏事实分离、主要矛盾、可执行主攻行动、14 条带独立编号的内容校验与复盘） | ✅ M6.5 后端就绪（已独立模块化，方便接手扩展） |
| [server-chart/src/guide/knowledge/](server-chart/src/guide/knowledge/README.md) | **行动引导知识库（成员 C）**：43 条逐字核验的经典原文 + 12 个方法论，标签/关键词检索，方法论说明唯一出口 | ✅ 已入库并接入 prompt 与响应 |
| [server-divine/](server-divine/README.md) | **占卜后端（成员 A）**：纯 TypeScript + `lunar-javascript` + Fastify（六爻纳甲：时间起卦 + 手摇铜钱、规则骨架与解读） | ✅ M5–M6 核心服务就绪（14/14 测试全绿：9 六爻算法 + 5 HTTP 接口） |
| [web-app/](web-app/README.md) | **网页端与安卓端基础（成员 B）**：TypeScript + React + Vite，排盘方盘、流年解读、行动引导与历史切换 | ✅ M3.5 核心界面跑通（待补 `/admin` 与 APK 打包） |
| [deploy/](deploy/README.md) | **后端上云编排（成员 B）**：Docker Compose、Nginx 统一网关、PostgreSQL 与生产环境变量模板 | ✅ 上云模板就绪 |
| [docs/交接与协作指南.md](docs/交接与协作指南.md) | **三方交接总览**：目录归属、各自调试命令与接口契约 | ✅ 已就绪 |
| [archive/](archive/README.md) | 历史原型归档包：`harmony-arkts-archive.zip`（原 ArkTS M3 原型与脚本） | 📦 已冻结打包归档 |
| [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) | 上游排盘引擎仓库（MIT），仅作抽取来源与对照参考 | 参考（未入库，需要时自行 clone） |

## 在线体验

网页版已部署到 GitHub Pages：**<https://dodvv.github.io/-/>**

打开即用，无需安装。注意它是**纯前端静态站点**，不含后端——要排盘/解卦，需在页面「系统」里把后端地址填成你自己部署的 `server-chart` / `server-divine`（或本地 `http://127.0.0.1:8787`）。部署流程见 [`.github/workflows/deploy-web-pages.yml`](.github/workflows/deploy-web-pages.yml)。

## 快速开始

打开两个 PowerShell 终端分别启动后端与网页端：

```powershell
# 终端 1：启动排盘与行动引导后端（默认 http://127.0.0.1:8787）
cd e:\wengua\server-chart
npm install
npm run dev
```

```powershell
# 终端 2：启动六爻问卦后端（默认 http://127.0.0.1:8788）
cd e:\wengua\server-divine
npm install
npm run dev
```

```powershell
# 终端 3（方案 A）：启动根目录「掌中乾坤」双掌网页版（http://127.0.0.1:8080）
cd e:\wengua
npm run dev:web
```

```powershell
# 终端 3（方案 B）：启动 React 工作台网页版（http://127.0.0.1:5173）
cd e:\wengua\web-app
npm install
npm run dev
```

> 仅需快速验证后端链路（自起自停，不写磁盘）可在 `server-chart/` 运行 `npm run demo`。

## 安全约定（v1.0.6+）

本项目近期完成了一轮安全加固，几条硬约定：

1. **密钥只放 `.env`**：`DEEPSEEK_API_KEY` 只存在于 `server-chart/.env`（已被根 `.gitignore` 与 `server-chart/.gitignore` 两层规则排除，`git status --ignored` 显示为 `!! server-chart/.env`）。任何代码、文档、示例、CI 配置中都不得出现真实密钥；`.env.example` 只留空值或占位符。

   `.gitignore` 使用 `.env` + `.env.*` 通配并显式豁免 `!.env.example` / `!.env.*.example`，因此 `.env.production`、`.env.prod`、`.env.local` 等各类变体都会被忽略，只有 `*.example` 模板可以入库。
2. **本地静态服务不暴露仓库**：`scripts/serve_web.mjs` 只托管 `www/` 白名单资源（`index.html`、`css/`、`js/`、`assets/`），禁止 `.env`、数据库、源码、文档被下载；拒绝隐藏文件与非白名单扩展名。
3. **匿名请求默认不落库**：两个后端对未携带 `x-user-id` 的请求只返回计算结果、不保存记录。详情见 [deploy/README.md](deploy/README.md)。
4. **不要提交构建产物与本地数据**：`www/`、`dist/`、`*.db`、`node_modules/`、`.env*`（除 `.example`）均不入库。

## 文档索引

- 团队交接与协作指南：[docs/交接与协作指南.md](docs/交接与协作指南.md)
- 后端使用入门：[server-chart/docs/使用指南.md](server-chart/docs/使用指南.md)
- 接口文档：[server-chart/docs/接口文档.md](server-chart/docs/接口文档.md)
- 排盘口径（时辰 / 真太阳时 / 闰月 / 晚子时）：[server-chart/docs/排盘口径说明.md](server-chart/docs/排盘口径说明.md)
- 行动引导模块交接：[server-chart/src/guide/README.md](server-chart/src/guide/README.md)
- 六爻问卦服务说明：[server-divine/README.md](server-divine/README.md)
- 手机端 OTA 热更新：[README_MOBILE_OTA.md](README_MOBILE_OTA.md)
- 网页端说明：[web-app/README.md](web-app/README.md)
- 上云部署说明：[deploy/README.md](deploy/README.md)
