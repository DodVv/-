# 部署与上云交接手册（`deploy/`）

> **负责角色**：成员 B（前端与后端上云工程师）

本目录提供一套开箱即用的容器化编排与统一网关配置，将 `web-app`（网页端）、`server-chart`（排盘 + 行动引导后端）、`server-divine`（六爻问卦后端，纯 TypeScript）、`postgres`（PostgreSQL 数据库）统一挂载在 Nginx 80 端口下。

## 文件说明

- [docker-compose.yml](docker-compose.yml)：PostgreSQL + `server-chart` + `server-divine` + `web-app` + Nginx 网关一键编排
- [nginx.conf](nginx.conf)：统一路由转发（`/` 走前端静态页，`/api/chart*`、`/api/guide*`、`/healthz` 走 `server-chart`，`/api/divine` 走 `server-divine`）
  - **前缀匹配说明**：外层网关只写了 `location /api/divine` 一条规则，Nginx 的 prefix 匹配是「以该字符串开头」，因此 `/api/divine`、`/api/divines`（历史列表）、`/api/divine/toss`、`/api/divine/interpret`、`/api/divine/prompt` 全部命中并转发到 `8788`，无需再单独声明 `/api/divines`。
- `../web-app/nginx.conf`：**web-app 镜像内部的 Nginx 配置**（SPA 回退 + 直接反代到两个后端）。注意这与网关的 `nginx.conf` 是两份不同的文件：外层网关负责统一入口，web-app 镜像自带的 nginx 负责自身静态资源与 API 反代。这份镜像内配置显式写了 `/api/divine` 与 `/api/divines` 两条 location。
- [.env.production.example](.env.production.example)：生产环境变量模板（上云时复制为 `.env`，勿提交真实密钥）
- `../server-chart/Dockerfile`、`../server-divine/Dockerfile`、`../web-app/Dockerfile`：镜像构建文件

## 匿名访问策略（生产必读）

两个后端默认**拒绝匿名落库**：请求未携带 `x-user-id` 时，服务只返回计算结果，不写入数据库（`server-chart/src/app.ts`、`server-chart/src/guide/routes.ts`、`server-divine/src/app.ts` 中均为 `save = ... && (userId !== 'anonymous' || config.allowAnonymousSave)`）。

- **生产环境务必由前端保证发送 `x-user-id`**。本项目两个前端都会自动带上该请求头：
  - `web-app/` 首次访问时生成 `web-xxxxxxxx` 存入 `localStorage` 后自动携带；
  - 根目录 `www/` 网页版使用固定默认标识 `zqk_web_user`（可在 `apiClient` 配置中改写）。
- 若确实需要允许匿名保存，在 `docker-compose.yml` 两个后端服务的 `environment` 中加上：

  ```yaml
  ALLOW_ANONYMOUS_SAVE: '1'
  ```

  也可以只在 `deploy/.env` 里写 `ALLOW_ANONYMOUS_SAVE=1`（compose 已通过 `${ALLOW_ANONYMOUS_SAVE:-0}` 透传给两个服务）。
- **风险提示**：开启后所有未带 `x-user-id` 的请求会共用同一个 `anonymous` 账号，**历史记录彼此可见**——任何匿名访客都能在 `/api/charts`、`/api/divines` 列表里看到其他匿名访客的数据。仅在你明确接受该风险（如内网演示）时才开启，公网生产请保持 `0`。

## 云服务器启动步骤

```bash
cd deploy
cp .env.production.example .env
# 编辑 .env 填入强密码与 DEEPSEEK_API_KEY
docker compose up -d --build
```

## 上云交接注意事项

1. **监听地址**：`server-chart` 代码默认 `HOST=127.0.0.1`（本地开发安全），容器内和跨机部署必须设为 `HOST=0.0.0.0`（`docker-compose.yml` 已配置）。
2. **数据库自动建表**：只要传入 `DATABASE_URL`，`server-chart` 启动时 `repo/pg.ts` 会幂等执行建表（`charts`、`interpretations`、`guide_records`、`guide_reviews`），无需手动跑 SQL。
3. **跨域与安卓端对接**：
   - 网页端通过同域 Nginx 访问 `/api/*`，无需额外跨域处理；
   - 若后续打包安卓 APK（如 Capacitor）直连云端域名/IP，需确认服务器已配置 HTTPS 证书（推荐 Caddy 或 Nginx + Certbot），并按需在 `server-chart` 中开启 CORS。
4. **问卦服务已接入**：`docker-compose.yml` 与 `nginx.conf` 已配置 `server-divine`（`8788` 端口）及 `/api/divine` 路由转发，直接和 `server-chart` 同栈运行、无需 Python 环境。
5. **镜像自带 tsx**：两个后端镜像使用 `npx tsx` 直接运行 TypeScript 源码，`tsx` 已列入 `dependencies`（不是 devDependencies），因此 `npm ci --omit=dev` 不会裁掉它，容器可离线启动。
