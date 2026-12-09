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

nginx.conf                       # 生产镜像的 Nginx 配置（SPA 回退 + API 反向代理）
Dockerfile                       # 多阶段构建：node 构建 → nginx 托管
```

## 本地启动（联调）

先启动后端服务（默认监听 `http://127.0.0.1:8787`）：

```powershell
cd ..\server-chart
npm run dev
```

再启动网页端（Vite 自动将 `/api/divine` 代理至 `127.0.0.1:8788`，`/api` 与 `/healthz` 代理至 `127.0.0.1:8787`）：

```powershell
cd ..\web-app
npm install
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。

> 代理顺序需要注意：`vite.config.ts` 中把 `/api/divine` 写在 `/api` **之前**。Vite 的 proxy 按声明顺序匹配，若 `/api` 在前，`/api/divine/*` 会被 `/api` 规则抢走并错误地发往 8787，占卜接口必然 404。新增代理规则时也要遵守「更长、更具体的前缀在前」。

## 生产部署（Docker）

`Dockerfile` 是标准的多阶段构建：

- **构建阶段**：基于 `node:24-alpine`，`npm ci` 装依赖后 `npm run build` 产出 `dist/`；
- **运行阶段**：基于 `nginx:1.27-alpine`，把 `dist/` 拷到 `/usr/share/nginx/html`，并用 `nginx.conf` 覆盖 `/etc/nginx/conf.d/default.conf`，对外暴露 `80` 端口。

`nginx.conf` 承担两件事：SPA 路由回退（`try_files $uri $uri/ /index.html`）与 API 反向代理：

| location | 反代目标 |
|---|---|
| `/api/chart`、`/api/charts` | `http://server-chart:8787` |
| `/api/guide`、`/api/guides` | `http://server-chart:8787` |
| `= /healthz` | `http://server-chart:8787/healthz` |
| `/api/divine`、`/api/divines` | `http://server-divine:8788` |

⚠️ **关键差异**：本地 Vite dev proxy **只在 `npm run dev` 时生效**，它是开发服务器的能力；`npm run build` 生成的静态产物不含任何代理配置，生产镜像完全依赖 `nginx.conf` 转发 API。因此：

- 走 Docker 部署：务必把 `nginx.conf` 一起打进镜像（`Dockerfile` 已处理），否则所有接口 404；
- **不走 Docker 的静态托管**（Nginx 静态目录、对象存储、CDN、Vercel/Netlify 等）：`nginx.conf` 完全不会生效，必须通过 `VITE_API_BASE_URL` 指定后端地址，否则所有 API 同样 404。

```bash
# 1. 构建前端镜像（在 web-app 目录下执行）
cd web-app
docker build -t daily-divination-web:latest .

# 2. 构建两个后端镜像（各自目录下都有 Dockerfile）
docker build -t server-chart:latest  ../server-chart
docker build -t server-divine:latest ../server-divine

# 3. 创建自定义网络，保证 nginx 能按服务名解析到后端
docker network create divination-net

# 4. 启动后端（容器名必须与 nginx.conf 中的 server-chart / server-divine 一致）
docker run -d --name server-chart  --network divination-net -p 8787:8787 server-chart:latest
docker run -d --name server-divine --network divination-net -p 8788:8788 server-divine:latest

# 5. 启动前端静态站点
docker run -d --name daily-divination-web --network divination-net -p 8080:80 daily-divination-web:latest
```

随后访问 `http://127.0.0.1:8080`。注意 `nginx.conf` 里写的是 `proxy_pass http://server-chart:8787` 与 `http://server-divine:8788`——这是 Docker 内置 DNS 的服务名解析，**容器必须与后端处于同一自定义网络**（默认 `bridge` 网络不支持按容器名解析）。若后端不在容器内或使用了别的服务名，需相应修改 `nginx.conf` 后重新构建镜像。

> 多服务一起部署时，直接用仓库根目录的 `deploy/docker-compose.yml` 更省事：它已把 `web-app`、`server-chart`、`server-divine`、`postgres` 放进同一网络，服务名与 `nginx.conf` 中的 `server-chart` / `server-divine` 天然对应，无需手工建网络。详见 [deploy/README.md](../deploy/README.md)。

## 校验与构建

```powershell
npm run typecheck
npm run build
```
