# 每日一算 · 网页端（`web-app`）

基于 **TypeScript + React + Vite** 构建，承担「网页版紫微斗数排盘与文化科普解读」「行动引导」以及后续「Web 管理后台（`/admin`）」功能。

## 目录结构

```
src/
├── api/client.ts                # 统一 HTTP 请求封装与 x-user-id 隔离
├── components/
│   ├── HeaderBar.tsx            # 顶部导航、用户标识切换、后端健康状态
│   ├── BirthFormPanel.tsx       # 出生录入、城市经度快捷点选、真太阳时校正口径
│   ├── ZiweiBoard.tsx           # 传统 4×4 十二宫方盘（移动端自适应）+ 三方四正/大限联动
│   ├── PalaceDetailPanel.tsx    # 单宫详情、空宫借星、生年四化与格局规则展开
│   ├── InterpretPanel.tsx       # 13 主题、流年/提问大模型解读、依据芯片与 Prompt 核对
│   ├── GuidePanel.tsx           # 行动引导分支（三栏事实分离、主要矛盾、主攻行动与复盘）
│   └── HistoryPanel.tsx         # 历史命盘切换与删除
├── data/presets.ts              # 城市经度预设、演示样例、方盘宫位坐标与三方四正计算
├── styles/app.css               # 桌面端方盘 + 移动端自适应样式
├── types/chart.ts               # 与 server-chart 对齐的 TypeScript 类型
├── App.tsx
└── main.tsx
```

## 本地启动（联调）

先启动后端服务（默认监听 `http://127.0.0.1:8787`）：

```powershell
cd ..\server-chart
npm run dev
```

再启动网页端（Vite 自动将 `/api` 与 `/healthz` 代理至 `127.0.0.1:8787`）：

```powershell
cd ..\web-app
npm install
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。

## 校验与构建

```powershell
npm run typecheck
npm run build
```
