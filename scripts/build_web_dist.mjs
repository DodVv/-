import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT = path.join(ROOT, 'www');

// 严格白名单：仅打包前端运行时所需文件，绝不夹带 server-chart / scratch / node_modules
const INCLUDE_FILES = ['index.html', 'ziwei-v2.html'];
const INCLUDE_DIRS = ['css', 'js', 'assets'];
const EXCLUDE_PATTERNS = [
  /[/\\]clench51([/\\]|$)/,
  /[/\\]video_ref([/\\]|$)/,
  /[/\\]_qa_preview\.png$/,
  /[/\\]v1-(left-curl|left-fist|right-)/,
  /[/\\]entry-three-cannon\.mjs$/
];

async function copyFiltered(src, dst) {
  const rel = path.relative(ROOT, src);
  if (EXCLUDE_PATTERNS.some((re) => re.test(rel))) return;
  const stat = await fs.stat(src);
  if (stat.isDirectory()) {
    await fs.mkdir(dst, { recursive: true });
    const entries = await fs.readdir(src);
    for (const name of entries) {
      await copyFiltered(path.join(src, name), path.join(dst, name));
    }
  } else {
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.copyFile(src, dst);
  }
}

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });

for (const f of INCLUDE_FILES) {
  await copyFiltered(path.join(ROOT, f), path.join(OUT, f));
}
for (const d of INCLUDE_DIRS) {
  await copyFiltered(path.join(ROOT, d), path.join(OUT, d));
}

console.log('[build_web_dist] built clean mobile web bundle into www/');
