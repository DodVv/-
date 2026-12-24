import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../js/core/apiClient.js', import.meta.url), 'utf8');
const mao = readFileSync(new URL('../js/core/maoEngine.js', import.meta.url), 'utf8');

function load() {
  const localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
  };
  const window = { location: { protocol: 'https:', hostname: 'example.com', port: '' }, localStorage };
  runInNewContext(mao, { window });
  runInNewContext(script, { window, URL, TextEncoder, setTimeout, clearTimeout, AbortController, fetch: () => Promise.reject(new Error('no network')) });
  return window.ZQK;
}

const preset = load().MaoEngine.analyze('', 'career');

function guide(over) {
  return Object.assign({
    guideId: 'g-1',
    analysis: {
      restatement: '先别默认自己顶上。',
      evidenceLedger: {
        verifiedFacts: [{ text: '明天下午彩排', source: 'user-stated' }],
        inferences: [{ text: '演示分工可能还没定', reasoning: '群里没人回' }],
        unknowns: [{ text: '明天由谁演示', whyItMatters: '有人接就不用重复准备' }]
      },
      contradiction: { principal: { statement: '明天由谁演示还不清楚。', why: '你说"没人回"，仅凭这一点看不出谁负责演示。' } }
    },
    actionPlan: {
      mainAction: { what: '私下问最清楚分工的人', why: '问清分工，才能决定要不要准备演示。', when: '建议今晚联系', successCriteria: '对方说出了演示人' },
      deferred: [{ item: '自己准备备用演示', reason: '只有确认还没安排人且时间够用时才考虑。' }],
      stopCondition: '有人接或时间不够就停。没答复不算确认。'
    },
    tradeoffs: [{ a: '抢时间准备', b: '先查清分工', currentEmphasis: 'b', floor: '没确认前不承诺接手。' }],
    safety: { disclaimer: '本内容为传统术数文化的科普与算法演示，不构成任何决策建议。' },
    meta: { mode: 'llm' }
  }, over);
}

test('在线结果不夹带本地预设的引文、出处与战役式步骤', () => {
  const { report } = load().ApiClient.mapGuideToReport(guide());
  assert.equal(report.quote, '');
  assert.equal(report.source, '');
  assert.equal(report.prompt, '');
  assert.equal(report.online, true);
  for (const text of [preset.quote, preset.source, ...preset.phases, ...preset.research]) {
    assert.equal(JSON.stringify(report).includes(text), false, `预设语料泄漏: ${text}`);
  }
  assert.match(report.mainContradiction, /明天由谁演示还不清楚/);
  assert.match(report.phases[0], /私下问最清楚分工的人/);
  assert.equal(report.firstStep.what, '私下问最清楚分工的人');
  assert.equal(report.firstStep.when, '建议今晚联系');
  assert.equal(report.firstStep.done, '对方说出了演示人');
});

test('事实、推断、止损各只出现一处，核实项只列未知', () => {
  const { report, aiText } = load().ApiClient.mapGuideToReport(guide());
  assert.deepEqual(Array.from(report.ledgerView.facts), ['明天下午彩排']);
  assert.deepEqual(Array.from(report.ledgerView.inferences), ['演示分工可能还没定']);
  assert.equal(report.ledgerView.tradeoffs.length, 1);
  assert.deepEqual(Array.from(report.research), ['明天由谁演示（有人接就不用重复准备）']);
  assert.equal(report.phases.join(' ').includes('【集中兵力'), false);
  assert.equal(report.phases.filter(p => p.includes('有人接或时间不够就停')).length, 1);
  assert.match(aiText, /^先别默认自己顶上/);
  assert.match(aiText, /【为什么先做这一步】问清分工/);
});

test('缺字段时不回落到预设语料，仍给出完整结构', () => {
  const { report } = load().ApiClient.mapGuideToReport({
    analysis: { evidenceLedger: {} },
    actionPlan: {},
    safety: {}
  });
  assert.equal(report.mainContradiction, '还看不出该先解决什么');
  assert.equal(report.firstStep, null);
  assert.equal(report.phases.length, 1);
  assert.match(report.phases[0], /本次没有可执行的下一步/);
  assert.equal(report.research[0], '本次没有需要额外核实的事项');
  assert.deepEqual(Array.from(report.ledgerView.facts), []);
  assert.equal(report.subNoise, '本次没有额外暂缓项');
});

test('断线不会被当成档案空白或今日无待办', async () => {
  const { ApiClient } = load();
  ApiClient.setConfig({ mode: 'live' });
  await assert.rejects(ApiClient.listGuides(), /no network/);
  await assert.rejects(ApiClient.getTodayGuides(), /no network/);
});
