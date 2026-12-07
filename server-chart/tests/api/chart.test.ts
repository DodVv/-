/** M2 接口回归：/api/chart 与 /api/charts 记录 CRUD。 */
import assert from 'node:assert/strict';
import { makeTestApp, SAMPLE_BIRTH } from '../helpers';

const { app } = makeTestApp();

// ── 健康检查 ──
{
  const res = await app.inject({ method: 'GET', url: '/healthz' });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.ok, true);
  assert.equal(body.repo, 'memory');
  assert.equal(body.llm, 'mock');
}

// ── 正常排盘：真太阳时生效、默认落库 ──
let chartId = '';
{
  const res = await app.inject({ method: 'POST', url: '/api/chart', payload: SAMPLE_BIRTH });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  assert.equal(body.chart.palaces.length, 12);
  assert.equal(body.chart.daXians.length, 12);
  assert.equal(body.meta.trueSolarUsed, true);
  assert.equal(body.meta.branch, 7, '14:30 @东经116.4° 应为未时（索引 7）');
  assert.equal(body.meta.dayOffset, 0);
  assert.equal(body.saved, true);
  assert.ok(body.chartId, '默认应落库并返回 chartId');
  assert.ok(body.analysis, '排盘结果应附带客观 analysis');
  assert.ok(Array.isArray(body.analysis.patterns), 'analysis.patterns 应为数组');
  assert.ok(Array.isArray(body.analysis.siHua), 'analysis.siHua 应为数组');
  assert.equal(typeof body.analysis.currentAge, 'number');
  chartId = body.chartId;
}

// ── save:false 不落库 ──
{
  const res = await app.inject({ method: 'POST', url: '/api/chart', payload: { ...SAMPLE_BIRTH, save: false } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().chartId, null);
  assert.equal(res.json().saved, false);
}

// ── 时辰不详：按子时排盘并给出警告 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart',
    payload: { gender: 'female', year: 1991, month: 5, day: 15, unknownTime: true, save: false },
  });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.meta.unknownTime, true);
  assert.equal(body.chart.birthInfo.hour, 0);
  assert.ok(
    body.meta.warnings.some((w: string) => w.includes('时辰不详')),
    '应提示按子时排盘',
  );
}

// ── 城市名自动匹配经度 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart',
    payload: { gender: 'male', year: 1990, month: 6, day: 15, clockHour: 14, clockMinute: 30, city: '杭州市', save: false },
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  assert.equal(body.meta.trueSolarUsed, true);
  assert.ok(body.meta.warnings.some((w: string) => w.includes('杭州')));
}

// ── 真太阳时跨日：乌鲁木齐 00:30 应回到前一日 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart',
    payload: { gender: 'male', year: 1990, month: 6, day: 15, clockHour: 0, clockMinute: 30, longitude: 87.6, save: false },
  });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.meta.dayOffset, -1);
  assert.equal(body.chart.birthInfo.day, 14);
  assert.ok(body.meta.warnings.some((w: string) => w.includes('排盘日已调整')));
}

// ── 非法输入 ──
{
  const missingClock = await app.inject({
    method: 'POST',
    url: '/api/chart',
    payload: { gender: 'male', year: 1990, month: 6, day: 15 },
  });
  assert.equal(missingClock.statusCode, 400);
  assert.equal(missingClock.json().error.code, 'CLOCK_REQUIRED');

  const badGender = await app.inject({ method: 'POST', url: '/api/chart', payload: { ...SAMPLE_BIRTH, gender: 'x' } });
  assert.equal(badGender.statusCode, 400);
  assert.equal(badGender.json().error.code, 'VALIDATION_FAILED');

  const badDate = await app.inject({ method: 'POST', url: '/api/chart', payload: { ...SAMPLE_BIRTH, month: 2, day: 30 } });
  assert.equal(badDate.statusCode, 400);
  assert.equal(badDate.json().error.code, 'ENGINE_REJECTED');

  const badClock = await app.inject({
    method: 'POST',
    url: '/api/chart',
    payload: { ...SAMPLE_BIRTH, clockHour: 24 },
  });
  assert.equal(badClock.statusCode, 400);
  assert.equal(badClock.json().error.code, 'VALIDATION_FAILED');
}

// ── 记录列表 / 详情 / 用户隔离 / 删除 ──
{
  const list = await app.inject({ method: 'GET', url: '/api/charts' });
  assert.equal(list.statusCode, 200);
  assert.equal(list.json().items.length, 1, '默认用户应只有一条记录');
  assert.equal(list.json().items[0].id, chartId);

  const detail = await app.inject({ method: 'GET', url: `/api/charts/${chartId}` });
  assert.equal(detail.statusCode, 200);
  assert.equal(detail.json().chart.palaces.length, 12);
  assert.ok(detail.json().analysis, '详情接口也应包含 analysis');

  const otherUser = await app.inject({ method: 'GET', url: `/api/charts/${chartId}`, headers: { 'x-user-id': 'other' } });
  assert.equal(otherUser.statusCode, 404, '不同用户不应对他人记录可见');

  const badUser = await app.inject({ method: 'GET', url: '/api/charts', headers: { 'x-user-id': '带空格 非法' } });
  assert.equal(badUser.statusCode, 400);
  assert.equal(badUser.json().error.code, 'INVALID_USER_ID');

  const del = await app.inject({ method: 'DELETE', url: `/api/charts/${chartId}` });
  assert.equal(del.statusCode, 200);
  assert.equal(del.json().deleted, true);

  const gone = await app.inject({ method: 'GET', url: `/api/charts/${chartId}` });
  assert.equal(gone.statusCode, 404);
}

console.log('✓ M2 /api/chart 与记录 CRUD 回归通过');
await app.close();
