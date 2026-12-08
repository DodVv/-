/**
 * 掌中乾坤 · 本地同源网页托管与双后端网关代理（零依赖）
 *
 * 默认监听 http://127.0.0.1:8080
 *  - /api/divine*  -> http://127.0.0.1:8788 (server-divine)
 *  - /api/*, /healthz -> http://127.0.0.1:8787 (server-chart)
 *  - 其余静态资源 -> 托管根目录 index.html, css/, js/, assets/, ota/
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8080);
const CHART_UPSTREAM = process.env.CHART_UPSTREAM || 'http://127.0.0.1:8787';
const DIVINE_UPSTREAM = process.env.DIVINE_UPSTREAM || 'http://127.0.0.1:8788';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function proxyRequest(req, res, targetOrigin) {
  const targetUrl = new URL(req.url || '/', targetOrigin);
  const headers = { ...req.headers, host: targetUrl.host };

  const proxyReq = http.request(
    targetUrl,
    {
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
    }
    res.end(
      JSON.stringify({
        error: {
          code: 'UPSTREAM_UNAVAILABLE',
          message: `上游服务未就绪（${targetOrigin}）：${err.message}`,
        },
      }),
    );
  });

  req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (pathname === '/api/divine' || pathname.startsWith('/api/divine/') || pathname.startsWith('/api/divines')) {
    proxyRequest(req, res, DIVINE_UPSTREAM);
    return;
  }

  if (pathname.startsWith('/api/') || pathname === '/healthz') {
    proxyRequest(req, res, CHART_UPSTREAM);
    return;
  }

  let safeRel = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (!safeRel) safeRel = 'index.html';

  const resolved = path.resolve(ROOT, safeRel);
  if (!resolved.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // 若非静态资源后缀则回退 index.html
    if (!path.extname(filePath)) {
      filePath = path.join(ROOT, 'index.html');
    } else {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'content-type': MIME_MAP[ext] || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`掌中乾坤 · 网页端同源服务已启动：http://${HOST}:${PORT}/`);
  console.log(`  代理 /api/chart* & /api/guide* -> ${CHART_UPSTREAM}`);
  console.log(`  代理 /api/divine*              -> ${DIVINE_UPSTREAM}`);
});
