# 每日一算 —— 基于 HarmonyOS 的双端命理应用（毕业设计）

传统术数文化科普与算法演示工具：鸿蒙 App（排盘 / 问卦）+ Web 管理端。
完整需求、分工、里程碑见 [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md)。

## 目录

| 路径 | 说明 | 状态 |
|---|---|---|
| [server-chart/](server-chart/README.md) | 排盘后端（Node.js + Fastify）：排盘、规则分析、大模型解读、记录 API，sqlite/PostgreSQL 双存储 | ✅ M2 完成 + M3 分析升级（DeepSeek 实测通过） |
| [harmony-app/](harmony-app/README.md) | 鸿蒙 App（ArkTS + ArkUI）：出生录入、十二宫与格局展示、历史切换、大模型流年/提问分析 | ✅ M3 基础可视化与分析闭环跑通（真机待验） |
| [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) | 上游排盘引擎仓库（MIT），仅作抽取来源与对照参考 | 参考（未入库，需要时自行 clone） |
| [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md) | 开发计划书 v0.9（含 M1–M3 执行记录、行动引导分支与真模型实测） | 持续更新 |

## 快速开始

```powershell
# 后端：一条命令看完整链路（自起自停，不写磁盘）
cd server-chart
npm install
npm run demo

# 后端常驻 + 浏览器调试台
npm run dev                 # http://127.0.0.1:8787/

# 鸿蒙端：用 DevEco Studio 打开 harmony-app 目录运行（详见 harmony-app/README.md）
# 或先无 GUI 编译一遍，确认工程能出包：
npm run build:harmony       # 自动找 DevEco → 产出 entry-default-unsigned.hap
```

## 文档索引

- 后端使用入门：[server-chart/docs/使用指南.md](server-chart/docs/使用指南.md)
- 接口文档：[server-chart/docs/接口文档.md](server-chart/docs/接口文档.md)
- 排盘口径（时辰 / 真太阳时 / 闰月 / 晚子时）：[server-chart/docs/排盘口径说明.md](server-chart/docs/排盘口径说明.md)
- 鸿蒙端说明：[harmony-app/README.md](harmony-app/README.md)

## 当前进度

- **M1**：从 ziwei-doushu 抽出 `lib/ziwei/` 为独立服务，20 个引擎回归全绿，口径文档产出
- **M2**：7 个 HTTP 接口 + 13 主题解读 + 缓存 + sqlite/PostgreSQL，回归与接口测试全绿
- **M3（核心闭环完成）**：
  - 后端升级：排盘直接输出格局与四化分析骨架；修复大限计算，新增流年（`targetYear`）与关注问题（`question`）分析、结构化依据 `basis` 返回；接入 DeepSeek API 端到端实测通过
  - 鸿蒙端 `harmony-app/`：出生录入（含常用城市快捷经度）→ 十二宫（命/身/限标记 + 单宫详情）→ 命中格局展示 → 历史记录切换 → 大模型分析与依据展示，内置离线示例盘；DevEco 6.1（SDK API 23）编译通过并在模拟器 `Pura 90` 重装拉起
- **M6.5（先行）**：行动引导分支后端（唯物主义侧，6 接口 + 规则版 + 校验测试）已合入 `server-chart`
- **待办**：真机签名验证、多案例大模型解读质量抽检、Web 管理端极简版（M4）、问卦分支（M5+）
