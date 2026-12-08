# 归档目录（Archive）

本目录存放因技术路线调整而冻结留档的历史原型与辅助脚本。

## `harmony-arkts-archive.zip`

- **归档时间**：2026-12-08（开发计划 v1.0 起，毕设取消 ArkTS 强制约束，端侧切换为「网页端 + 安卓端」）
- **包含内容**（共 31 个文件，约 1.25 MB）：
  - `harmony-app/`：原鸿蒙端 ArkTS + ArkUI 工程完整源码、配置文件与模拟器运行截图（27 个受控文件）
  - `server-chart-harmony-scripts/`：原后端配套鸿蒙构建与校验脚本（`build-harmony.ps1`、`gen-harmony-sample.ts`、`validate-harmony.ts`）
  - `README.txt`：归档说明
- **还原方式**：如需回顾或恢复编译，直接解压 `harmony-app/` 至仓库根目录，并将 `server-chart-harmony-scripts/` 下脚本放回 `server-chart/scripts/` 即可。
