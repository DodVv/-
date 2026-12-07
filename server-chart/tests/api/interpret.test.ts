/** M2 接口回归：/api/chart/interpret 解读链路（mock 模型）与缓存。 */
import assert from 'node:assert/strict';
import { makeTestApp, SAMPLE_BIRTH } from '../helpers';

const { app } = makeTestApp();

const chartRes = await app.inject({ method: 'POST', url: '/api/chart', payload: SAMPLE_BIRTH });
assert.equal(chartRes.statusCode, 200);
const chartJson = chartRes.json().chart as Record<string, unknown>;
const chartId = chartRes.json().chartId as string;

// ── 首次解读：走模型（mock），不命中缓存 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'love' },
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  assert.equal(body.topic, 'love');
  assert.equal(body.label, '感情婚姻');
  assert.equal(body.cached, false);
  assert.equal(body.model, 'mock-model');
  assert.equal(body.promptVersion, 'chart-interpret-v2');
  assert.equal(typeof body.chartHash, 'string');
  assert.equal(body.chartHash.length, 64);
  assert.ok(body.basis && typeof body.basis.daXianText === 'string', '应返回结构化 basis');
  assert.ok(Array.isArray(body.basis.patterns), 'basis.patterns 应为数组');
  assert.ok(body.text.includes('模拟解读'), 'mock 模型应返回可辨认的占位文本');
}

// ── 二次解读：命中缓存，内容一致 ──
{
  const first = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'love' },
  });
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'love' },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().cached, true, '同一张盘同一主题应命中缓存');
  assert.equal(res.json().text, first.json().text);

  const refreshed = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'love', refresh: true },
  });
  assert.equal(refreshed.json().cached, false, 'refresh:true 应绕过缓存');
}

// ── 不同主题不串缓存 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'career' },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().cached, false);
  assert.equal(res.json().label, '事业职业');
}

// ── chartId 方式 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chartId, topic: 'overview' },
  });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal(res.json().label, '命格总览');
}

// ── 非法请求 ──
{
  const noChart = await app.inject({ method: 'POST', url: '/api/chart/interpret', payload: { topic: 'love' } });
  assert.equal(noChart.statusCode, 400);
  assert.equal(noChart.json().error.code, 'CHART_REQUIRED');

  const badTopic = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'not-a-topic' },
  });
  assert.equal(badTopic.statusCode, 400);
  assert.equal(badTopic.json().error.code, 'VALIDATION_FAILED');

  const unknownId = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chartId: '00000000-0000-4000-8000-000000000000', topic: 'love' },
  });
  assert.equal(unknownId.statusCode, 404);

  const badChart = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: { palaces: [] }, topic: 'love' },
  });
  assert.equal(badChart.statusCode, 400);
  assert.equal(badChart.json().error.code, 'INVALID_CHART');
}

// ── prompt 调试接口：不调模型也能核对「解读依据」 ──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/chart/prompt',
    payload: { chart: chartJson, topic: 'career', targetYear: 2026, question: '近期工作发展倾向如何？' },
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  assert.equal(body.label, '事业职业');
  assert.ok(body.user.includes('【命盘数据】'));
  assert.ok(body.user.includes('主题：事业职业'));
  assert.ok(body.user.includes('近期工作发展倾向如何？'));
  assert.ok(body.user.includes('2026 / 丙午年'));
  assert.ok(body.system.includes('绝对化'), 'system prompt 应包含反绝对化约束');
  assert.ok(body.user.includes('【已识别格局】'));
  assert.equal(body.basis.targetYear, 2026);
  assert.equal(body.basis.targetYearGanZhi, '丙午年');
}

// ── 目标流年与关注问题隔离缓存 ──
{
  const qRes = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'career', targetYear: 2026, question: '近期工作发展倾向如何？' },
  });
  assert.equal(qRes.statusCode, 200, qRes.body);
  const qBody = qRes.json();
  assert.equal(qBody.cached, false);
  assert.equal(qBody.targetYear, 2026);
  assert.equal(qBody.question, '近期工作发展倾向如何？');
  assert.ok(qBody.text.includes('近期工作发展倾向如何？'));

  const qHit = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'career', targetYear: 2026, question: '近期工作发展倾向如何？' },
  });
  assert.equal(qHit.json().cached, true, '相同流年与问题应命中缓存');

  const otherYear = await app.inject({
    method: 'POST',
    url: '/api/chart/interpret',
    payload: { chart: chartJson, topic: 'career', targetYear: 2027, question: '近期工作发展倾向如何？' },
  });
  assert.equal(otherYear.json().cached, false, '不同流年不应误命中缓存');
}

console.log('✓ M2 /api/chart/interpret 解读与缓存回归通过');
await app.close();
