/**
 * 无 DevEco 环境下的静态体检：harmony-app 工程的配置与引用是否自洽。
 *
 * 覆盖：
 *  1. 所有 .json5 / .json 可解析
 *  2. bundleName、权限、页面入口、Ability 配置
 *  3. $string / $color / $media 引用能在资源里找到
 *  4. .ets 里的相对 import 都能落到真实文件
 *  5. 内置示例盘导出齐全
 *
 * 用法：npm run validate:harmony
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSON5 from 'json5';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, '..', '..', 'harmony-app');

if (!existsSync(appRoot)) {
  console.error(`✗ 找不到 ${appRoot}，先生成/拷贝工程`);
  process.exit(1);
}

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail?: string): void => {
  if (ok) passed++;
  else failures.push(`${name}${detail ? `：${detail}` : ''}`);
};

const SKIP_DIRS = new Set(['.git', 'build', 'oh_modules', '.hvigor', '.cxx', '.idea', 'node_modules']);

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(appRoot);
const json5Files = files.filter((f) => f.endsWith('.json5'));
const jsonFiles = files.filter((f) => f.endsWith('.json'));
const etsFiles = files.filter((f) => f.endsWith('.ets'));

// 1) 解析
const parsed = new Map<string, unknown>();
for (const f of json5Files) {
  try {
    parsed.set(f, JSON5.parse(readFileSync(f, 'utf8')));
    check(`json5 可解析 ${f.slice(appRoot.length + 1)}`, true);
  } catch (err) {
    check(`json5 可解析 ${f.slice(appRoot.length + 1)}`, false, (err as Error).message);
  }
}
for (const f of jsonFiles) {
  try {
    parsed.set(f, JSON.parse(readFileSync(f, 'utf8')));
    check(`json 可解析 ${f.slice(appRoot.length + 1)}`, true);
  } catch (err) {
    check(`json 可解析 ${f.slice(appRoot.length + 1)}`, false, (err as Error).message);
  }
}

const appJson = parsed.get(join(appRoot, 'AppScope', 'app.json5')) as { app?: Record<string, unknown> } | undefined;
const moduleJson = parsed.get(join(appRoot, 'entry', 'src', 'main', 'module.json5')) as
  | { module?: Record<string, unknown> }
  | undefined;
const mainPages = parsed.get(join(appRoot, 'entry', 'src', 'main', 'resources', 'base', 'profile', 'main_pages.json')) as
  | { src?: string[] }
  | undefined;

// 2) 关键字段
check('bundleName', appJson?.app?.bundleName === 'com.example.meiriyisuan', String(appJson?.app?.bundleName));
check('AppScope icon 引用', appJson?.app?.icon === '$media:app_icon', String(appJson?.app?.icon));
check('module name=entry', moduleJson?.module?.name === 'entry', String(moduleJson?.module?.name));
check('mainElement=EntryAbility', moduleJson?.module?.mainElement === 'EntryAbility', String(moduleJson?.module?.mainElement));
check('pages 指向 $profile:main_pages', moduleJson?.module?.pages === '$profile:main_pages', String(moduleJson?.module?.pages));

const permissions = (moduleJson?.module?.requestPermissions ?? []) as { name?: string }[];
check(
  'INTERNET 权限',
  permissions.some((p) => p.name === 'ohos.permission.INTERNET'),
  JSON.stringify(permissions),
);

const abilities = (moduleJson?.module?.abilities ?? []) as Record<string, unknown>[];
const entryAbility = abilities.find((a) => a.name === 'EntryAbility');
check('EntryAbility 存在', entryAbility !== undefined);
if (entryAbility) {
  const srcEntry = String(entryAbility.srcEntry ?? '');
  check('srcEntry 文件存在', existsSync(join(appRoot, 'entry', 'src', 'main', srcEntry)), srcEntry);
  check('ability icon 引用', entryAbility.icon === '$media:app_icon', String(entryAbility.icon));
  check('startWindowIcon 引用', entryAbility.startWindowIcon === '$media:app_icon', String(entryAbility.startWindowIcon));
}

// 3) 资源引用
const stringFiles = files.filter((f) => /resources[\\/]base[\\/]element[\\/]string\.json$/.test(f));
const colorFiles = files.filter((f) => /resources[\\/]base[\\/]element[\\/]color\.json$/.test(f));
const mediaFiles = files.filter((f) => /resources[\\/]base[\\/]media[\\/]/.test(f));

const names = (list: string[], key: string): Set<string> => {
  const out = new Set<string>();
  for (const f of list) {
    const obj = parsed.get(f) as Record<string, { name?: string }[]> | undefined;
    for (const item of obj?.[key] ?? []) if (item.name) out.add(item.name);
  }
  return out;
};
const stringNames = names(stringFiles, 'string');
const colorNames = names(colorFiles, 'color');
const mediaNames = new Set(mediaFiles.map((f) => f.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '')));

const refs: { kind: string; name: string }[] = [];
for (const value of [appJson?.app?.icon, appJson?.app?.label, entryAbility?.icon, entryAbility?.startWindowIcon, entryAbility?.startWindowBackground, entryAbility?.description, entryAbility?.label, moduleJson?.module?.description]) {
  if (typeof value !== 'string') continue;
  const m = /^\$(string|color|media):(.+)$/.exec(value);
  if (m) refs.push({ kind: m[1], name: m[2] });
}
for (const ref of refs) {
  const ok = ref.kind === 'string' ? stringNames.has(ref.name) : ref.kind === 'color' ? colorNames.has(ref.name) : mediaNames.has(ref.name);
  check(`${ref.kind} 资源 ${ref.name}`, ok);
}

// 4) 页面
const pages = mainPages?.src ?? [];
check('main_pages 含 pages/Index', pages.includes('pages/Index'), JSON.stringify(pages));
for (const page of pages) {
  check(`页面文件 ${page}.ets`, existsSync(join(appRoot, 'entry', 'src', 'main', 'ets', `${page}.ets`)));
}

// 5) .ets 相对 import 可解析
const importRe = /from\s+'(\.[^']+)'/g;
for (const f of etsFiles) {
  const text = readFileSync(f, 'utf8');
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(text)) !== null) {
    const target = resolve(dirname(f), m[1]);
    const ok = existsSync(target) || existsSync(`${target}.ets`) || existsSync(`${target}.ts`);
    check(`import ${m[1]} (${f.slice(appRoot.length + 1)})`, ok);
  }
}

// 6) 示例盘导出
const sample = join(appRoot, 'entry', 'src', 'main', 'ets', 'data', 'SampleChart.ets');
const sampleText = existsSync(sample) ? readFileSync(sample, 'utf8') : '';
check('SampleChart 导出 SAMPLE_CHART', sampleText.includes('export const SAMPLE_CHART'));
check('SampleChart 导出 SAMPLE_META', sampleText.includes('export const SAMPLE_META'));
check('SampleChart 导出 SAMPLE_ANALYSIS', sampleText.includes('export const SAMPLE_ANALYSIS'));
check('SampleChart 至少有 12 个宫', (sampleText.match(/"branch":/g)?.length ?? 0) >= 12);

const fileCount = files.length;
console.log(`\n[validate-harmony] 检查 ${fileCount} 个文件，${passed} 项通过，${failures.length} 项失败`);
if (failures.length) {
  for (const f of failures) console.error('  ✗ ' + f);
  process.exit(1);
}
console.log('✓ harmony-app 工程静态体检通过（配置/权限/页面/资源/import/示例盘）');
