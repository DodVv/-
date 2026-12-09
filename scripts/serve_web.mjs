/**
 * 掌中乾坤 · 本地同源网页托管与双后端网关代理（零依赖）
 *
 * 默认监听 http://127.0.0.1:8080
 *  - /api/divine*  -> http://127.0.0.1:8788 (server-divine)
 *  - /api/*, /healthz -> http://127.0.0.1:8787 (server-chart)
 *  - 其余静态资源 -> 仅托管 www/ 下的白名单文件
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_ROOT = path.join(ROOT, 'www');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8080);
const CHART_UPSTREAM = process.env.CHART_UPSTREAM || 'http://127.0.0.1:8787';
const DIVINE_UPSTREAM = process.env.DIVINE_UPSTREAM || 'http://127.0.0.1:8788';
const STATIC_SOURCES = ['index.html', 'css', 'js', 'assets'];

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
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function ensureWebRoot() {
  if (fs.existsSync(WEB_ROOT)) return;

  fs.mkdirSync(WEB_ROOT, { recursive: true });
  for (const source of STATIC_SOURCES) {
    const sourcePath = path.join(ROOT, source);
    if (fs.existsSync(sourcePath)) {
      fs.cpSync(sourcePath, path.join(WEB_ROOT, source), { recursive: true });
    }
  }
}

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

function reject(res, status, message) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(message);
}

ensureWebRoot();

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

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch (error) {
    if (error instanceof URIError) {
      reject(res, 400, 'Bad Request');
      return;
    }
    throw error;
  }

  const segments = decodedPath.split(/[\\/]+/);
  if (segments.some((segment) => segment.startsWith('.'))) {
    reject(res, 403, 'Forbidden');
    return;
  }

  const safeRel = decodedPath.replace(/^[\\/]+/, '');
  const requestedPath = safeRel || 'index.html';
  const resolved = path.resolve(WEB_ROOT, requestedPath);
  if (resolved !== WEB_ROOT && !resolved.startsWith(WEB_ROOT + path.sep)) {
    reject(res, 403, 'Forbidden');
    return;
  }

  let filePath = resolved;
  let stats;
  try {
    stats = fs.statSync(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
  }

  if (!stats || !stats.isFile()) {
    // 无扩展名的前端路由回退到 index.html，其余资源不暴露目录或其他文件。
    if (!path.extname(filePath)) {
      filePath = path.join(WEB_ROOT, 'index.html');
    } else {
      reject(res, 404, 'Not Found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  if (!Object.hasOwn(MIME_MAP, ext)) {
    reject(res, 403, 'Forbidden');
    return;
  }

  try {
    stats = fs.statSync(filePath);
    if (!stats.isFile()) {
      reject(res, 404, 'Not Found');
      return;
    }
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      reject(res, 404, 'Not Found');
      return;
    }
    throw error;
  }

  res.writeHead(200, {
    'content-type': MIME_MAP[ext],
    'cache-control': 'no-store',
  });
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      reject(res, 404, 'Not Found');
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`掌中乾坤 · 网页端同源服务已启动：http://${HOST}:${PORT}/`);
  console.log(`  代理 /api/chart* & /api/guide* -> ${CHART_UPSTREAM}`);
  console.log(`  代理 /api/divine*              -> ${DIVINE_UPSTREAM}`);
});
