import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const pkg = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));
const version = process.env.OTA_VERSION || pkg.version || '1.0.0';
const notes = process.env.OTA_NOTES || '素宣白描手稿风全量重构 · 紫微拨弧 + 3D 白描物理六爻 + 奇门暗格 + 右掌朱批';
const repo = process.env.GITHUB_REPOSITORY || 'DodVv/-';
const tag = process.env.OTA_TAG || `v${version}`;

const otaDir = path.join(ROOT, 'ota');
await fs.mkdir(otaDir, { recursive: true });

const zipPath = path.join(otaDir, 'www-bundle.zip');
await fs.rm(zipPath, { force: true });

// 跨平台打包 www 目录内容到 ota/www-bundle.zip（根目录直接含 index.html，符合 Capgo 规范）
if (process.platform === 'win32') {
  execSync(`pwsh -NoProfile -Command "Compress-Archive -Path 'www\\*' -DestinationPath 'ota\\www-bundle.zip' -Force"`, { stdio: 'inherit', cwd: ROOT });
} else {
  execSync(`cd www && zip -r ../ota/www-bundle.zip .`, { stdio: 'inherit', cwd: ROOT });
}

const zipBytes = await fs.readFile(zipPath);
const checksum = crypto.createHash('sha256').update(zipBytes).digest('hex');

const manifest = {
  version,
  tag,
  url: `https://github.com/${repo}/releases/download/${tag}/www-bundle.zip`,
  checksum,
  notes,
  publishedAt: new Date().toISOString()
};

await fs.writeFile(path.join(otaDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('[build_ota_bundle] generated ota/www-bundle.zip & ota/manifest.json for', tag, 'sha256:', checksum.slice(0, 12) + '...');
