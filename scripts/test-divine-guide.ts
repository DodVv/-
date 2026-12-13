import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp as buildDivineApp } from '../server-divine/src/app';
import { loadConfig as loadDivineConfig } from '../server-divine/src/config';
import { MemoryRepo as DivineRepo } from '../server-divine/src/repo/memory';
import { divineHash } from '../server-divine/src/services/interpret-service';
import { buildApp as buildGuideApp } from '../server-chart/src/app';
import { loadConfig } from '../server-chart/src/config';
import { MemoryRepo } from '../server-chart/src/repo/memory';
import { createLlm } from '../server-chart/src/services/llm';

test('天地否初爻动变天雷无妄：起卦、解读校验、行动引导与回看', async (t) => {
  const divineConfig = loadDivineConfig({});
  const guideConfig = loadConfig({});
  const divineRepo = new DivineRepo();
  const guideRepo = new MemoryRepo();
  const facts = {
    benGuaName: '天地否', bianGuaName: '天雷无妄',
    shiPosition: 3, yingPosition: 6, movingPositions: [1],
  };
  const example = '如果项目刚开始就卡住，先向负责人确认哪一步的交付要求没对齐，再决定改哪一处。';
  let modelCalls = 0;
  const divineApp = buildDivineApp({
    config: divineConfig,
    repo: divineRepo,
    llm: {
      mode: 'deepseek', model: 'stub',
      async complete(messages, options) {
        assert.equal(options?.json, true);
        assert.ok(messages[0]?.content.includes(example));
        modelCalls++;
        if (modelCalls === 1) return { text: '回复内容不是 JSON', model: 'stub' };
        if (modelCalls === 2) return { text: JSON.stringify({ chartFacts: facts }), model: 'stub' };
        if (modelCalls === 3) throw new Error('synthetic upstream failure');
        const factsLine = messages[1]?.content.split('\n').find(line => line.startsWith('校验字段（chartFacts）：'));
        assert.ok(factsLine);
        const chartFacts = JSON.parse(factsLine.slice('校验字段（chartFacts）：'.length));
        if (modelCalls === 4 || modelCalls === 7) chartFacts.movingPositions = [2];
        const commentary = modelCalls === 5 ? '第三爻发动。' : example;
        return { text: JSON.stringify({ chartFacts, commentary }), model: 'stub' };
      },
    },
  });
  const guideApp = buildGuideApp({ config: guideConfig, repo: guideRepo, llm: createLlm(guideConfig.llm) });
  t.after(async () => {
    await Promise.all([divineApp.close(), guideApp.close()]);
  });
  const headers = { 'x-user-id': 'handoff-test' };
  const cast = await divineApp.inject({
    method: 'POST', url: '/api/divine', headers,
    payload: { datetime: '2026-06-15T14:30:00+08:00', question: '近期项目推进是否顺利？',
      method: 'coin', throws: [6, 8, 8, 7, 7, 7] },
  });
  assert.equal(cast.statusCode, 200, cast.body);
  const chart = cast.json().chart;
  assert.equal(chart.benGua.name, '天地否');
  assert.equal(chart.bianGua.name, '天雷无妄');
  assert.deepEqual(chart.analysis.movingPositions, [1]);
  const legacyCache = {
    id: 'legacy-v3',
    divineHash: divineHash(chart),
    model: 'stub',
    promptVersion: 'liuyao-interpret-v3',
    text: '旧版 v3 六爻解读',
    createdAt: '2026-06-15T06:30:00.000Z',
  };
  await divineRepo.saveInterpretation(legacyCache);

  const interpret = async (divineId = cast.json().divineId) => {
    const response = await divineApp.inject({
      method: 'POST', url: '/api/divine/interpret', headers, payload: { divineId },
    });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  const invalidJson = await interpret();
  const invalidSchema = await interpret();
  const unavailable = await interpret();
  const wrongFacts = await interpret();
  const wrongProse = await interpret();
  for (const [fallback, reason] of [
    [invalidJson, 'invalid-json'], [invalidSchema, 'invalid-schema'], [unavailable, 'upstream-error'],
    [wrongFacts, 'chart-mismatch'], [wrongProse, 'invalid-commentary'],
  ]) {
    assert.equal(fallback.fallbackReason, reason);
    assert.equal(fallback.guideSeed.source.mode, 'rule-only');
    assert.equal(fallback.cached, false);
    assert.deepEqual(fallback.guideSeed.structuredHint, { hexagram: '天地否之天雷无妄', ...facts });
    assert.match(fallback.guideSeed.statement, /动爻第1爻/);
    assert.doesNotMatch(fallback.text, /第三爻发动/);
    assert.equal(await divineRepo.getInterpretation(fallback.divineHash, 'stub', fallback.promptVersion), null);
  }

  const accepted = await interpret();
  assert.equal(accepted.guideSeed.source.mode, 'llm');
  assert.equal(accepted.promptVersion, 'liuyao-interpret-v4');
  assert.equal(accepted.guideSeed.source.promptVersion, accepted.promptVersion);
  assert.equal(accepted.cached, false);
  assert.doesNotMatch(accepted.text, /旧版 v3 六爻解读/);
  assert.ok(accepted.text.includes(example));
  assert.equal(accepted.guideSeed.statement, wrongFacts.guideSeed.statement);
  assert.equal(accepted.guideSeed.source.divineHash, accepted.divineHash);
  const cached = await interpret();
  assert.equal(cached.cached, true);
  assert.deepEqual(cached.guideSeed, accepted.guideSeed);
  assert.equal(modelCalls, 6);

  const stillCast = await divineApp.inject({
    method: 'POST', url: '/api/divine', headers,
    payload: { datetime: '2026-06-15T14:30:00+08:00', question: '近期项目推进是否顺利？',
      method: 'coin', throws: [8, 8, 8, 7, 7, 7] },
  });
  assert.equal(stillCast.statusCode, 200, stillCast.body);
  const still = stillCast.json();
  assert.deepEqual(still.chart.analysis.movingPositions, []);
  const inventedMovement = await interpret(still.divineId);
  assert.equal(inventedMovement.fallbackReason, 'chart-mismatch');
  assert.equal(inventedMovement.guideSeed.source.mode, 'rule-only');
  assert.deepEqual(inventedMovement.guideSeed.structuredHint.movingPositions, []);
  assert.equal(await divineRepo.getInterpretation(inventedMovement.divineHash, 'stub', inventedMovement.promptVersion), null);
  const stillAccepted = await interpret(still.divineId);
  assert.equal(stillAccepted.guideSeed.source.mode, 'llm');
  assert.equal(stillAccepted.guideSeed.structuredHint.bianGuaName, null);
  assert.deepEqual(stillAccepted.guideSeed.structuredHint.movingPositions, []);

  const submitGuide = (reference: unknown) => guideApp.inject({
    method: 'POST', url: '/api/guide', headers,
    payload: {
      userQuestion: '我这周被退回了两次项目方案。昨天六爻显示天地否。如何确认修改要求？',
      divinationHypothesis: reference,
      context: { userId: headers['x-user-id'] },
      options: { mode: 'rule-only' },
    },
  });
  for (const seed of [wrongFacts.guideSeed, cached.guideSeed]) {
    const guide = await submitGuide(seed);
    assert.equal(guide.statusCode, 200, guide.body);
    const result = guide.json();
    assert.deepEqual(result.divinationReference, seed);
    assert.deepEqual(result.analysis.evidenceLedger.verifiedFacts, [
      { text: '我这周被退回了两次项目方案', source: 'user-stated' },
    ]);
    const detail = await guideApp.inject({ method: 'GET', url: '/api/guide/' + result.guideId, headers });
    assert.equal(detail.statusCode, 200, detail.body);
    assert.deepEqual(detail.json().divinationReference, seed);
  }
  const inconsistent = await submitGuide({
    ...cached.guideSeed, structuredHint: { ...cached.guideSeed.structuredHint, movingPositions: [2] },
  });
  assert.equal(inconsistent.statusCode, 400, inconsistent.body);
  assert.match(inconsistent.body, /INVALID_DIVINE_REFERENCE/);
});
