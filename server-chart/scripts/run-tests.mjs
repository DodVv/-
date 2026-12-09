// 测试顺序执行器：每个测试单独起一个 tsx 子进程，互不污染。
// 覆盖 scripts/regression（引擎算法）与 tests（HTTP 接口）。
// 用法：node scripts/run-tests.mjs   （或 npm test）
import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const tsxCli = join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');

const suites = [
  { name: '引擎算法', dir: join(root, 'scripts', 'regression') },
  { name: 'HTTP 接口', dir: join(root, 'tests', 'api') },
  { name: '知识库', dir: join(root, 'tests', 'knowledge') },
];

let passed = 0;
let total = 0;
const failed = [];

for (const suite of suites) {
  if (!existsSync(suite.dir)) continue;
  const files = readdirSync(suite.dir).filter((f) => f.endsWith('.test.ts')).sort();
  console.log(`\n──── ${suite.name}（${files.length} 个）────`);
  for (const f of files) {
    total++;
    const r = spawnSync(process.execPath, [tsxCli, join(suite.dir, f)], { stdio: 'inherit' });
    if (r.status === 0) passed++;
    else failed.push(`${suite.name}/${f}`);
  }
}

console.log('');
console.log(`[run-tests] ${passed}/${total} 通过${failed.length ? `，失败：${failed.join(', ')}` : ''}`);
if (failed.length) process.exit(1);
