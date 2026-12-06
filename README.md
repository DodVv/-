# 每日一算 —— 基于 HarmonyOS 的双端命理应用（毕业设计）

传统术数文化科普与算法演示工具：鸿蒙 App（排盘 / 问卦）+ Web 管理端。
完整需求、分工、里程碑见 [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md)。

## 目录

| 路径 | 说明 | 状态 |
|---|---|---|
| [server-chart/](server-chart/README.md) | 排盘后端（Node.js + Fastify）：排盘、解读、记录 API，sqlite/PostgreSQL 双存储 | ✅ M2 完成，23 回归全绿 |
| [harmony-app/](harmony-app/README.md) | 鸿蒙 App（ArkTS + ArkUI）：出生录入、十二宫展示、解读 | 🚧 M3 雏形（模拟器实测跑通，真机待验） |
| [ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu) | 上游排盘引擎仓库（MIT），仅作抽取来源与对照参考 | 参考（未入库，需要时自行 clone） |
| [开发计划-鸿蒙双端算命应用.md](开发计划-鸿蒙双端算命应用.md) | 开发计划书 v0.7（含 M1/M2 执行记录附录） | 持续更新 |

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
- **M2**：7 个 HTTP 接口 + 13 主题解读 + 缓存 + sqlite/PostgreSQL，23/23 回归全绿
- **M3（进行中）**：`harmony-app/` Demo 工程完成——出生录入 → 排盘 → 十二宫 → 解读，内置离线示例盘；
  本机 DevEco 6.1（SDK API 23）**编译通过**，并在模拟器 Pura 90（HarmonyOS 6.1.0(23)）上
  **装包跑通**：首屏示例盘、在线排盘、生成解读三动作实测，截图见 [harmony-app/docs/screenshots](harmony-app/docs/screenshots)
- 待办：真机签名验证、历史记录、大限/流年切换、问卦分支（M5+）
