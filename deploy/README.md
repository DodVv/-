# 部署与上云交接手册（`deploy/`）

> **负责角色**：成员 B（前端与后端上云工程师）

本目录提供一套开箱即用的容器化编排与统一网关配置，将 `web-app`（网页端）、`server-chart`（排盘 + 行动引导后端）、`postgres`（PostgreSQL 数据库）统一挂载在 Nginx 80 端口下，并已预留后续 `server-divine`（问卦 Python 服务）的网关转发位。

## 文件说明

- [docker-compose.yml](docker-compose.yml)：PostgreSQL + `server-chart` + `web-app` + Nginx 网关一键编排
- [nginx.conf](nginx.conf)：统一路由转发（`/` 走前端静态页，`/api/chart*`、`/api/guide*`、`/healthz` 走 `server-chart`，预留 `/api/divine*`）
- [.env.production.example](.env.production.example)：生产环境变量模板（上云时复制为 `.env`，勿提交真实密钥）
- `../server-chart/Dockerfile`、`../web-app/Dockerfile`：前后端镜像构建文件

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
