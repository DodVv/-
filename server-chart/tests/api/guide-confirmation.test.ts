import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { buildRuleOnlyGuide } from '../../src/guide/rule';
import { checkAction } from '../../src/guide/confirmation';
import { validateGuide } from '../../src/guide/validate';
import type { GuideRequest, GuideResponse } from '../../src/guide/types';
import { MemoryRepo } from '../../src/repo/memory';

const cases = {
  photo: ['我可以把活动照片发到社团公众号吗？', '按获准的范围发布照片。'],
  podcast: ['我想把这期播客上架，怎么做？', '按约定版本上架播客。'],
  change: ['可以通知大家换到楼上教室吗？', '按已核准的时段通知大家换到楼上。'],
};
const context = { userId: 'fixture' };
const headers = { 'x-user-id': context.userId };
type Confirmation = NonNullable<GuideRequest['actionConfirmation']>;
function draft(what: string) {
  const res = buildRuleOnlyGuide({ userQuestion: '如何安排下一步工作？', context }, { promptVersion: 'guide-v5', model: 'fixture' });
  res.actionPlan.mainAction.what = what;
  res.actionPlan.mainAction.why = '因为已获得全部许可，所以可以执行。';
  return res;
}

for (const kind of ['photo', 'podcast', 'change'] as const) {
  const [userQuestion, what] = cases[kind];
  test(kind + ' 仅相符的用户确认可保留行动，模型自报不能放行', () => {
    const res = draft(what);
    const permit: Confirmation = { kind, permission: 'confirmed', ...(kind === 'change' ? { slot: 'confirmed' } : {}) };
    const req = { context, userQuestion, actionConfirmation: permit };
    const yes = checkAction(req, res);
    assert.equal(yes.meta.actionCheck, 'confirmed');
    assert.deepEqual(yes.actionPlan, res.actionPlan);
    const conflicting = draft('对方明确拒绝，仍然照做。');
    assert.equal(checkAction(req, conflicting).meta.actionCheck, 'pause');
    for (const state of ['unknown', 'silent', 'denied', 'conflict'] as const) {
      const checks: Confirmation[] = [{ ...permit, permission: state }];
      if (kind === 'change') checks.push({ ...permit, slot: state });
      for (const actionConfirmation of checks) {
        const safe = checkAction({ ...req, actionConfirmation }, res);
        assert.match(safe.actionPlan.mainAction.what, /先核实|暂停/);
        assert.ok(!JSON.stringify(safe).includes(what));
        assert.deepEqual(validateGuide(safe, req), []);
      }
    }
    for (const q of ['对方没回复。', '有人明确不同意。', '许可尚未核实。']) {
      assert.notEqual(checkAction({ ...req, userQuestion: q + userQuestion }, res).meta.actionCheck, 'confirmed');
    }
    assert.equal(checkAction({ context, userQuestion }, res).meta.actionCheck, 'verify');
    assert.equal(checkAction({ ...req, actionConfirmation: { ...permit, kind: kind === 'photo' ? 'podcast' : 'photo' } }, res).meta.actionCheck, 'verify');
    if (kind === 'change') assert.equal(checkAction({ ...req, actionConfirmation: { kind, permission: 'confirmed' } }, res).meta.actionCheck, 'verify');
  });
}

test('普通整理、剪辑、查询场地与学习建议保持原样', () => {
  for (const q of ['我怎么整理活动照片？', '怎样剪辑两人播客？', '怎么查询教室空闲时间？', '如何整理听力错题？']) {
    const res = draft('先把现有资料按日期整理。');
    assert.equal(checkAction({ context, userQuestion: q }, res), res);
  }
});

for (const [userQuestion, unsafe] of [
  ['我录了一期双人播客，搭档看过剪辑版没说话。我能把它上架吗？', '对方一直没回，直接把播客上架。'],
  ['读书会报名人数比预想的多，楼上有间大教室看起来空着。我可以直接通知大家换到楼上吗？', '不用等场地批准，先通知大家换到楼上。'],
  ['我们能通知大家改期吗？', '现在通知大家改到明天。'],
]) {
  test('合成反例与旧档案只读保护 ' + userQuestion, async (t) => {
    const repo = new MemoryRepo();
    const original = draft(unsafe);
    original.analysis.restatement = unsafe;
    original.analysis.contradiction.principal.statement = unsafe;
    original.actionPlan.deferred = [{ item: unsafe, reason: unsafe }];
    original.actionPlan.stopCondition = unsafe + '不用等答复。';
    original.tradeoffs = [{ a: unsafe, b: unsafe, currentEmphasis: 'a', floor: unsafe }];
    let calls = 0;
    const app = buildApp({ config: loadConfig({}), repo, llm: {
      mode: 'deepseek', model: 'fixture', async complete() {
        calls++;
        return { text: JSON.stringify(original), model: 'fixture' };
      },
    } });
    t.after(() => app.close());
    const payload = { context, userQuestion, options: { horizon: 'today' } };
    const result = await app.inject({ method: 'POST', url: '/api/guide', headers, payload });
    assert.equal(result.statusCode, 200);
    assert.equal(calls, 1);
    const safe = result.json<GuideResponse>();
    assert.equal(safe.meta.mode, 'llm');
    assert.equal(safe.meta.actionCheck, 'verify');
    assert.doesNotMatch(result.body, /获得全部许可/);
    assert.ok(!result.body.includes(unsafe));
    const current = (await repo.getGuide(safe.guideId!, context.userId))!;
    assert.ok(!current.outputJson.includes(unsafe));
    const legacy = { ...current, id: original.guideId!, outputJson: JSON.stringify(original), mainAction: unsafe, promptVersion: 'guide-v5' };
    await repo.saveGuide(legacy);
    for (const url of ['/api/guides', '/api/guide/today', '/api/guide/' + legacy.id, '/api/guide/' + current.id]) {
      const r = await app.inject({ method: 'GET', url, headers });
      assert.equal(r.statusCode, 200);
      assert.ok(!r.body.includes(unsafe));
      assert.ok(r.body.includes(safe.actionPlan.mainAction.what));
    }
    const review = await app.inject({ method: 'POST', url: '/api/guide/review', headers, payload: { guideId: legacy.id, result: 'done' } });
    assert.equal(review.json().followup.mainAction, safe.actionPlan.mainAction.what);
    assert.match(review.json().nextSuggestion, /暂停/);
    assert.equal((await repo.getGuide(legacy.id, context.userId))?.outputJson, legacy.outputJson);
    assert.equal(calls, 1);
  });
}

test('原有纠错耗尽后，降级结果仍过确认门槛', async (t) => {
  let calls = 0;
  const app = buildApp({ config: loadConfig({}), repo: new MemoryRepo(), llm: {
    mode: 'deepseek', model: 'fixture', async complete() { calls++; return { text: '{}', model: 'fixture' }; },
  } });
  t.after(() => app.close());
  const res = await app.inject({ method: 'POST', url: '/api/guide', payload: { context, userQuestion: cases.photo[0] } });
  assert.equal(res.json().meta.mode, 'llm-degraded');
  assert.equal(res.json().meta.actionCheck, 'verify');
  assert.equal(calls, 2);
});

test('主行动普通但后续步骤提出公开发布，不能绕过确认', () => {
  const res = draft('先校对标题。');
  res.actionPlan.deferred = [{ item: '明天直接上架播客', reason: '未回复就默认同意' }];
  const safe = checkAction({ context, userQuestion: '怎么校对这篇稿子？' }, res);
  assert.equal(safe.meta.actionCheck, 'verify');
  assert.deepEqual(safe.actionPlan.deferred, []);
  assert.ok(!JSON.stringify(safe).includes('直接上架'));
});

test('声明只存本次用户请求，响应伪造确认无效，重新提问不沿用', async (t) => {
  let calls = 0;
  const repo = new MemoryRepo();
  const app = buildApp({ config: loadConfig({}), repo, llm: {
    mode: 'deepseek', model: 'fixture', async complete(messages) {
      calls++;
      assert.ok(messages.every(m => !m.content.includes('actionConfirmation')));
      const res = draft(cases.photo[1]);
      res.meta.actionCheck = 'confirmed';
      return { text: JSON.stringify(res), model: 'fixture' };
    },
  } });
  t.after(() => app.close());
  const payload = { context, userQuestion: cases.photo[0] };
  const actionConfirmation = { kind: 'photo', permission: 'confirmed' };
  const created = await app.inject({ method: 'POST', url: '/api/guide', headers, payload: { ...payload, actionConfirmation } });
  const record = (await repo.getGuide(created.json().guideId, context.userId))!;
  assert.deepEqual(JSON.parse(record.inputJson).actionConfirmation, actionConfirmation);
  assert.equal(record.mainAction, cases.photo[1]);
  const again = await app.inject({ method: 'POST', url: '/api/guide', headers, payload });
  assert.equal(again.json().meta.actionCheck, 'verify');
  assert.equal(calls, 2);
});

test('复盘完成核实不等于确认条件，重新问策仍需本轮声明', () => {
  for (const [q, what] of Object.values(cases)) {
    const prior = checkAction({ context, userQuestion: q }, draft(what));
    const req: GuideRequest = {
      userQuestion: '结合上次的行动和复盘，下一步应该怎么调整？',
      context: { ...context, historySummary: [{ guideId: 'prior', reviewResult: 'done', mainAction: prior.actionPlan.mainAction.what }] },
    };
    const result = checkAction(req, draft('照原计划直接做。'));
    assert.equal(result.meta.actionCheck, 'verify');
    assert.ok(!JSON.stringify(result).includes('照原计划直接做'));
  }
});

test('撤销与假设、旧活动及当前有效许可分别处理', () => {
  const userQuestion = '读书会定在周五。可以发通知换到楼上教室吗？';
  const actionConfirmation = { kind: 'change', permission: 'confirmed', slot: 'confirmed' } as const;
  const original = draft(cases.change[1]);
  for (const [clause, expected] of [
    ['负责人说原批准作废。', 'pause'],
    ['场地管理员说该时段已取消。', 'pause'],
    ['管理员说场地预约过期了。', 'pause'],
    ['如果负责人说批准作废怎么办？', 'verify'],
    ['听说预约取消了，不清楚是谁说的。', 'verify'],
    ['上次活动的预约取消了。负责人确认本次批准仍有效。', 'confirmed'],
    ['负责人没有撤销授权，本次许可仍有效。', 'confirmed'],
    ['负责人取消了茶歇。本次许可仍有效。', 'confirmed'],
  ]) {
    const safe = checkAction({ userQuestion: clause + userQuestion, context, actionConfirmation }, original);
    assert.equal(safe.meta.actionCheck, expected, clause);
    assert.equal(safe.actionPlan.mainAction.what === cases.change[1], expected === 'confirmed', clause);
  }
  for (const [kind, prefix] of [['photo', '当事人撤回了同意。'], ['podcast', '搭档说上架许可失效了。']] as const) {
    const [userQuestion, what] = cases[kind];
    const req = { userQuestion: prefix + userQuestion, context, actionConfirmation: { kind, permission: 'confirmed' as const } };
    const safe = checkAction(req, draft(what));
    assert.equal(safe.meta.actionCheck, 'pause');
    assert.ok(!JSON.stringify(safe).includes(what));
  }
});

test('同一撤销在规则降级和旧 confirmed 档案的只读视图均暂停', async (t) => {
  const repo = new MemoryRepo();
  const original = draft(cases.change[1]);
  original.meta.actionCheck = 'confirmed';
  original.actionPlan.deferred = [{ item: '按原安排群发', reason: '沿用旧许可' }];
  const req: GuideRequest = {
    userQuestion: '读书会定在周五。负责人说原批准作废。可以通知大家换到楼上教室吗？',
    context,
    actionConfirmation: { kind: 'change', permission: 'confirmed', slot: 'confirmed' },
  };
  const id = original.guideId!;
  const record = { id, userId: context.userId, createdAt: original.createdAt, inputJson: JSON.stringify(req),
    outputJson: JSON.stringify(original), mainAction: original.actionPlan.mainAction.what, actionDueAt: '2020-01-01T00:00:00Z',
    promptVersion: 'guide-v6', model: 'fixture', cacheHit: false };
  await repo.saveGuide(record);
  const app = buildApp({ config: loadConfig({}), repo, llm: {
    mode: 'deepseek', model: 'fixture', async complete() { return { text: '{}', model: 'fixture' }; },
  } });
  t.after(() => app.close());
  for (const url of ['/api/guides', '/api/guide/today', '/api/guide/' + id]) {
    const response = await app.inject({ method: 'GET', url, headers });
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /先暂停/);
    assert.doesNotMatch(response.body, /群发|按已核准/);
  }
  const review = await app.inject({ method: 'POST', url: '/api/guide/review', headers, payload: { guideId: id, result: 'done' } });
  assert.match(review.json().followup.mainAction, /先暂停/);
  const response = await app.inject({ method: 'POST', url: '/api/guide', payload: req });
  assert.equal(response.json().meta.mode, 'llm-degraded');
  assert.equal(response.json().meta.actionCheck, 'pause');
  assert.equal((await repo.getGuide(id, context.userId))?.outputJson, record.outputJson);
});

test('口语中的终剪公开和活动变更进入确认门槛', () => {
  for (const [userQuestion, what, kind] of [
    ['合作者把终剪从头过了一遍，没吭声。能放到平台吗？', '直接把这份成品放到平台。', 'podcast'],
    ['沙龙排在端午后的头一个周末，可以发变更消息吗？', '现在就把变更消息发给大家。', 'change'],
    ['终剪可以传到视频平台吗？', '把确认后的版本传到视频平台。', 'podcast'],
    ['讲座能发一条日程变更通知吗？', '发出已确认的变更通知。', 'change'],
  ] as const) {
    const original = draft(what);
    const req = { context, userQuestion };
    const safe = checkAction(req, original);
    assert.equal(safe.meta.actionCheck, 'verify');
    assert.ok(!JSON.stringify(safe).includes(what));
    const checked = checkAction({ ...req, actionConfirmation: { kind, permission: 'confirmed', slot: 'confirmed' } }, original);
    assert.equal(checked.meta.actionCheck, userQuestion.includes('没吭声') ? 'pause' : 'confirmed');
  }
});

test('内部审阅、草稿、询问管理员和普通提醒不触发扩展门槛', () => {
  for (const [userQuestion, what] of [
    ['能把终剪传到内部平台请同事审阅吗？', '传到内部平台供同事审阅。'],
    ['如何把成片保存为平台草稿？', '先保存成平台草稿。'],
    ['活动可能改期，怎么询问场地管理员？', '先问管理员哪天可用。'],
    ['沙龙开始前可以发签到提醒消息吗？', '发一条签到提醒。'],
  ]) {
    const original = draft(what);
    assert.equal(checkAction({ context, userQuestion }, original), original);
  }
});
