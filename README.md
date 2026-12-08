# 每日一算 —— 双端命理应用（毕业设计）

传统术数文化科普与算法演示工具：**网页端（网页版排盘 + Web 管理后台）+ 安卓端（Android）**。
完整需求、技术路线变更（v1.0）与里程碑见 [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md)。

## 目录

| 路径 | 说明 | 状态 |
|---|---|---|
| [server-chart/](server-chart/README.md) | 排盘与行动引导后端（Node.js + TypeScript + Fastify）：排盘、规则格局、大模型流年/提问解读、行动引导，sqlite/PostgreSQL 双存储 | ✅ M1–M3 + M6.5 完成（24/24 回归全绿，DeepSeek 实测通过） |
| [web-app/](web-app/README.md) | 网页端（TypeScript + React + Vite）：出生录入（谷歌风格年月下拉）、十二宫传统方盘、单宫与格局详情、流年解读、行动引导与历史切换 | ✅ M3.5 排盘与行动引导核心界面跑通（待补 `/admin` 管理后台） |
| [archive/](archive/README.md) | 历史原型归档包：`harmony-arkts-archive.zip`（原 ArkTS M3 原型与脚本） | 📦 已冻结打包归档 |
| [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) | 上游排盘引擎仓库（MIT），仅作抽取来源与对照参考 | 参考（未入库，需要时自行 clone） |
| [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md) | 开发计划书 v1.0（已更新为网页端先行 + 安卓端路线） | 持续更新 |

## 快速开始

打开两个 PowerShell 终端分别启动后端与网页端：

```powershell
# 终端 1：启动后端（默认 http://127.0.0.1:8787）
cd e:\wengua\server-chart
npm install
npm run dev
```

```powershell
# 终端 2：启动网页端（默认 http://127.0.0.1:5173，自动代理 /api 至 8787）
cd e:\wengua\web-app
npm install
npm run dev
```

> 仅需快速验证后端链路（自起自停，不写磁盘）可在 `server-chart/` 运行 `npm run demo`。

## 文档索引

- 后端使用入门：[server-chart/docs/使用指南.md](server-chart/docs/使用指南.md)
- 接口文档：[server-chart/docs/接口文档.md](server-chart/docs/接口文档.md)
- 排盘口径（时辰 / 真太阳时 / 闰月 / 晚子时）：[server-chart/docs/排盘口径说明.md](server-chart/docs/排盘口径说明.md)
- 网页端说明：[web-app/README.md](web-app/README.md)

## 当前进度

- **M1–M2（后端基础完成）**：`lib/ziwei/` 引擎独立抽取、7 个 HTTP 接口 + 13 主题解读 + sqlite/PostgreSQL 双存储、20 引擎 + 3 HTTP 回归全绿
- **M3 & M6.5（分析深化与行动引导后端）**：
  - 排盘同步输出格局/四化/当前大限骨架；支持流年（`targetYear`）与关注问题（`question`）大模型解读及结构化 `basis` 回显，接入 DeepSeek 实测通过
  - 行动引导分支后端（唯物主义侧，6 接口 + 规则版降级 + 18 条校验 + 22 测试断言）已落地
- **v1.0 端侧切换与 M3.5（当前主线）**：
  - 毕设取消 ArkTS 强制约束，原 `harmony-app/` M3 原型已完整打包归档至 [archive/harmony-arkts-archive.zip](archive/harmony-arkts-archive.zip)
  - 新建 `web-app/`（React + TypeScript + Vite），完成网页版排盘（传统十二宫方盘、三方四正联动、大限切换、谷歌风格年月选择）、大模型流年解读（含 Prompt 核对）、行动引导界面与历史记录切换
- **待办**：Web 管理后台（M4 `/admin`）、问卦后端（M5–M6 Python 六爻/大六壬）、安卓手机端打包/适配（M7）
