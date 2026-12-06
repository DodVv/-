/**
 * 一条命令看完整链路：`npm run demo`
 *
 * 自带内存库 + 当前 LLM_MODE（默认 mock），在临时端口起一个真实 HTTP 服务，
 * 依次调用健康检查 → 排盘 → 解读 → 二次解读（缓存）→ 历史列表，最后自动关闭。
 * 不需要另开终端、不写磁盘、不依赖外部服务。
 */
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import { MemoryRepo } from '../src/repo/memory';
import { createLlm } from '../src/services/llm';

const BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const line = (title: string) => console.log(`\n──── ${title} ────`);

const config = { ...loadConfig(process.env), interpretCache: true };
const repo = new MemoryRepo();
const llm = createLlm(config.llm);
const app = buildApp({ config, repo, llm });
await repo.init();
await app.listen({ host: '127.0.0.1', port: 0 });
const address = app.server.address();
const port = typeof address === 'object' && address ? address.port : 0;
const base = `http://127.0.0.1:${port}`;
console.log(`demo 服务已起在 ${base}（repo=memory, llm=${llm.mode}）`);
if (llm.mode === 'mock') console.log('提示：当前是 mock 模型，解读是占位文本；配置 DEEPSEEK_API_KEY 后自动切真实模型。');

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json()) as T & { error?: { code: string; message: string } };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data.error?.code}: ${data.error?.message}`);
  return data;
}

try {
  line('1. 健康检查');
  const health = await api<{ ok: boolean; repo: string; llm: string; model: string; topics: number }>('GET', '/healthz');
  console.log(`ok=${health.ok}  repo=${health.repo}  llm=${health.llm}/${health.model}  主题数=${health.topics}`);

  line('2. 排盘 POST /api/chart');
  const chartRes = await api<{
    chartId: string;
    chart: { birthInfo: { year: number; month: number; day: number; hour: number }; mingGongBranch: number; shenGongBranch: number; wuxingJuName: string; palaces: unknown[]; daXians: unknown[] };
    meta: { trueSolarUsed: boolean; longitude: number; longitudeCorrectionMinutes: number; equationOfTimeMinutes: number; branch: number; dayOffset: number; warnings: string[] };
  }>('POST', '/api/chart', {
    name: '示例',
    gender: 'male',
    year: 1990,
    month: 6,
    day: 15,
    clockHour: 14,
    clockMinute: 30,
    longitude: 116.4,
  });
  const c = chartRes.chart;
  console.log(`chartId=${chartRes.chartId}`);
  console.log(
    `排盘日=${c.birthInfo.year}-${c.birthInfo.month}-${c.birthInfo.day} ${BRANCH[c.birthInfo.hour]}时（索引 ${c.birthInfo.hour}）`,
  );
  console.log(`命宫=${BRANCH[c.mingGongBranch]} 身宫=${BRANCH[c.shenGongBranch]} 五行局=${c.wuxingJuName}`);
  console.log(
    `真太阳时：${chartRes.meta.trueSolarUsed ? '已应用' : '未应用'}；经度修正 ${chartRes.meta.longitudeCorrectionMinutes.toFixed(1)} 分，均时差 ${chartRes.meta.equationOfTimeMinutes.toFixed(1)} 分`,
  );
  console.log(`十二宫 ${c.palaces.length} 个，大限 ${c.daXians.length} 个`);
  if (chartRes.meta.warnings.length) console.log(`提示：${chartRes.meta.warnings.join('；')}`);

  line('3. 解读 POST /api/chart/interpret（首次，未命中缓存）');
  const first = await api<{ label: string; text: string; cached: boolean; model: string; chartHash: string }>(
    'POST',
    '/api/chart/interpret',
    { chartId: chartRes.chartId, topic: 'love' },
  );
  console.log(`主题=${first.label}  缓存=${first.cached}  模型=${first.model}`);
  console.log(`chartHash=${first.chartHash.slice(0, 16)}…`);
  console.log('解读正文（前 4 行）：');
  console.log(first.text.split('\n').slice(0, 4).join('\n'));

  line('4. 同一主题再请求（应命中缓存）');
  const second = await api<{ cached: boolean }>('POST', '/api/chart/interpret', { chartId: chartRes.chartId, topic: 'love' });
  console.log(`缓存命中=${second.cached}（应为 true）`);

  line('5. 历史列表 GET /api/charts');
  const list = await api<{ items: { id: string; name: string | null; mingGongBranch: number }[] }>('GET', '/api/charts');
  console.log(`共 ${list.items.length} 条`);
  for (const item of list.items) console.log(`- ${item.id}  ${item.name ?? '（无名）'}  命宫=${BRANCH[item.mingGongBranch]}`);

  console.log('\n✅ 全链路通过。想继续玩：');
  console.log('   npm run dev      # 起常驻服务 → 浏览器打开 http://127.0.0.1:8787/');
  console.log('   或直接 curl：见 docs/使用指南.md');
} finally {
  await app.close();
  await repo.close();
}
