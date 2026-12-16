import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildApp } from '../../src/app';
import archived from '../fixtures/guide-v4-novel.json';
import { test } from 'node:test';
import { loadConfig } from '../../src/config';
import { CITATIONS } from '../../src/guide/knowledge/citations';
import { buildMethodologyHint, signalsFromRequest } from '../../src/guide/knowledge/select';
import { buildGuidePrompt } from '../../src/guide/prompt';
import { buildRuleOnlyGuide } from '../../src/guide/rule';
import { parseGuideJson, getGuide, guide, GUIDE_PROMPT_VERSION, screenInput } from '../../src/guide/service';
import type { GuideRequest, GuideResponse } from '../../src/guide/types';
import { validateGuide } from '../../src/guide/validate';
import { MemoryRepo } from '../../src/repo/memory';

const request = (userQuestion: string): GuideRequest => ({ userQuestion, context: { userId: 'fixture' } });
const rehearsal = request('明天下午彩排。我在群里问谁演示，没人回。我要不要自己顶上？');
const vague = request('项目进度很乱');
const silence = request('我昨天把方案发给同事。对方没回，是不是不认可？');
const undated = request('同事没回我发的方案，是不是觉得不行？');
const venue = request('我申请的场地还没收到回复，是不是被拒了？');
const { system } = buildGuidePrompt(rehearsal);
type Draft = Pick<GuideResponse, 'analysis' | 'actionPlan' | 'safety' | 'tradeoffs'>;

// Test the example the model actually sees. Other drafts are hand-written fixtures.
const example: Draft = JSON.parse(system.slice(system.lastIndexOf('\n{') + 1));
function draft(reply: string, unknown: string, why: string, what: string, done: string): Draft {
  return {
    analysis: {
      restatement: reply, confidence: 'low',
      evidenceLedger: { verifiedFacts: [], inferences: [], unknowns: [{ text: unknown, whyItMatters: why }] },
      contradiction: {
        pairs: [{ a: '现在作判断', b: unknown, isPrincipal: true }],
        principal: { statement: unknown, why, dominantSide: unknown }, nature: 'non-antagonistic',
      },
    },
    actionPlan: {
      mainAction: { what, why, when: '下一次联系时', successCriteria: done, effort: 'low' },
      deferred: [], stopCondition: '得到明确答复后就停止追问。',
    },
    tradeoffs: [], safety: example.safety,
  };
}
const clarify = draft('下一次必须交的是什么？', '下一次要交什么还不清楚。',
  '知道要交什么，才能判断先做哪一步。', '向提出需求的人核实下次交付物，记下对方的答复。', '能写出下一次要交的具体东西。');
const check = draft('没回消息，还看不出对方是否认可。', '对方有没有看过方案还不清楚。',
  '先确认对方看过，才能判断是否需要追问意见。', '问那位同事：“昨天发的方案你看过了吗？”', '收到看过或还没看的答复。');
check.analysis.evidenceLedger.verifiedFacts.push({ text: '我昨天把方案发给同事', source: 'user-stated' });

const neutral = draft('没回消息，还看不出对方是否认可。', '同事是否看到方案还不清楚。',
  '先确认对方看过，才能判断是否需要追问意见。', '问同事：“之前发的方案你看到了吗？”', '收到看过或还没看的答复。');
neutral.actionPlan.mainAction.when = '今晚';
const booking = draft('没收到回复，还不能判断申请被拒。', '场地申请的处理状态未知。',
  '知道处理状态，才能决定是否另找场地。', '通过提交申请的渠道问：“我的场地申请处理到哪一步了？”', '收到明确的申请状态。');

function fixture(...answers: string[]) {
  const calls: string[] = [];
  const deps = {
    config: loadConfig({}), repo: new MemoryRepo(),
    llm: {
      mode: 'deepseek' as const, model: 'fixture',
      async complete(messages: { content: string }[]) {
        assert.equal(messages[0].content, system);
        calls.push(messages[1].content);
        return { text: answers[calls.length - 1] ?? '', model: 'fixture' };
      },
    },
  };
  return { calls, deps };
}

test('v6 沿用输出结构和召回提示，不注入文库原文', () => {
  assert.equal(GUIDE_PROMPT_VERSION, 'guide-v7');
  assert.match(system, /首句直接答/);
  assert.match(system, /删掉用户已明确回答的问题/);
  assert.match(system, /备选场地在活动实际日期和时段能不能用/);
  assert.match(system, /还不清楚是否确认.*明确说已确认或尚未确认时按原话/);
  assert.match(system, /搭档看过剪辑，但还没同意发布/);
  assert.match(system, /短句，一句只讲一件事/);
  assert.doesNotMatch(system, /在犹豫是否换工作/);
  for (const req of [rehearsal, vague, silence, request('论文快截止了，怎么跟组员协商分工？')]) {
    const { user } = buildGuidePrompt(req);
    const hint = buildMethodologyHint(signalsFromRequest(req));
    assert.ok(hint && user.includes(hint));
    assert.ok(!CITATIONS.some(c => user.includes(c.text) || system.includes(c.text)));
  }
  assert.throws(() => screenInput(request('进度很乱')), /问题过于笼统/);
});

// These checks describe prompt instructions and fixture text, not a production filter.
test('提示词覆盖代拟话术、理由、停止条件及疑问边界', () => {
  assert.match(system, /所有字段.*代拟话术.*why.*stopCondition/);
  assert.match(system, /动机、紧迫感、身份分工、数字或状态/);
  assert.match(system, /不补过去日期、既定日程或期限/);
  assert.match(system, /渠道、资源或授权不明，先核实/);
  assert.match(system, /沉默或无人反对不算明确同意.*未获必要确认.*不建议发布或通知/);
  assert.match(system, /核实所得.*不代表获准执行.*只有一类也算完成/);
  assert.match(example.actionPlan.mainAction.when, /^建议/);
  assert.match(system, /疑问不能写成用户已下的判断/);
  assert.match(system, /首句只问一个.*下一次必须交的是什么？/);
  assert.ok(!system.includes('场地申请'));
  assert.equal(clarify.analysis.restatement, '下一次必须交的是什么？');
  assert.doesNotMatch(JSON.stringify(clarify), /五条|5 条|白花一周/);
});

test('日期对照夹具保留已知昨天，没给日期时只建议今晚', () => {
  assert.match(buildGuidePrompt(silence).user, /我昨天把方案发给同事/);
  assert.match(check.actionPlan.mainAction.what, /昨天发的方案/);
  assert.doesNotMatch(buildGuidePrompt(undated).user, /昨天/);
  assert.doesNotMatch(JSON.stringify(neutral), /昨天|已经认定|直接当成/);
  assert.match(neutral.actionPlan.mainAction.what, /之前发的方案/);
  assert.equal(neutral.actionPlan.mainAction.when, '今晚');
});

for (const [req, sample, first] of [
  [rehearsal, example, '先别默认自己顶上。'],
  [vague, clarify, '下一次必须交的是什么？'],
  [undated, neutral, '没回消息，还看不出对方是否认可。'],
  [venue, booking, '没收到回复，还不能判断申请被拒。'],
  [silence, check, '没回消息，还看不出对方是否认可。'],
] as const) {
  test('合成夹具首轮通过并回看原行动：' + req.userQuestion, async () => {
    const { calls, deps } = fixture(JSON.stringify(sample));
    const res = await guide(req, deps);
    assert.equal(calls.length, 1);
    assert.equal(res.meta.mode, 'llm');
    assert.deepEqual(validateGuide(res, req), []);
    assert.ok(res.analysis.restatement.startsWith(first));
    assert.deepEqual(res.actionPlan.mainAction, sample.actionPlan.mainAction);
    const question = req === vague ? res.analysis.restatement : res.actionPlan.mainAction.what;
    assert.equal(question.match(/？/g)?.length, 1);
    assert.ok(res.actionPlan.actionDueAt && res.actionPlan.nextReviewAt && res.guideId);
    assert.deepEqual((await getGuide(res.guideId, req.context.userId, deps))?.actionPlan, res.actionPlan);
  });
}

for (const version of ['guide-v2', 'guide-v3', 'guide-v4', 'guide-v5']) {
  test(version + ' 同输入档案不替代新请求，旧版本仍可读', async () => {
    const { calls, deps } = fixture(JSON.stringify(example));
    const old = buildRuleOnlyGuide(rehearsal, { promptVersion: version, model: 'fixture' });
    old.meta.mode = 'llm';
    const id = old.guideId!;
    await deps.repo.saveGuide({
      id, userId: rehearsal.context.userId, inputJson: JSON.stringify(rehearsal), outputJson: JSON.stringify(old),
      createdAt: old.createdAt, promptVersion: old.meta.promptVersion, model: old.meta.model, cacheHit: false,
    });
    const fresh = await guide(rehearsal, deps);
    assert.equal(calls.length, 1);
    assert.equal(fresh.meta.mode, 'llm');
    assert.equal(fresh.meta.promptVersion, 'guide-v7');
    assert.equal(fresh.meta.cacheHit, false);
    assert.notEqual(fresh.guideId, id);
    assert.equal((await getGuide(id, rehearsal.context.userId, deps))?.meta.promptVersion, version);
  });
}

test('把沉默写成无人负责会触发事实纠错，第二次结构无效仍回退', async () => {
  const wrong = structuredClone(example);
  wrong.analysis.evidenceLedger.verifiedFacts.push({ text: '没人负责演示', source: 'user-stated' });
  const { calls, deps } = fixture(JSON.stringify(wrong), '{}');
  const res = await guide(rehearsal, deps);
  assert.equal(calls.length, 2);
  assert.match(calls[1], /事实栏只允许逐字复制/);
  assert.equal(res.meta.mode, 'llm-degraded');
  assert.ok(res.actionPlan.mainAction.what);
  assert.deepEqual(res.analysis.evidenceLedger.verifiedFacts, []);
});

// 脱敏的 v4 真回复仅用于离线回放。manualCriteria 由人评审，校验通过不代表语义合格。
for (const sample of archived) {
  test('v4 历史回复回放 /api/guide：' + sample.question, async (t) => {
    const req = request(sample.question);
    const raw = JSON.stringify(sample.reply);
    const parsed = parseGuideJson(raw);
    const base = buildRuleOnlyGuide(req, { promptVersion: 'guide-v4', model: 'fixture' });
    assert.deepEqual(validateGuide({ ...base, ...parsed }, req), sample.violations);
    const { calls, deps } = fixture(raw);
    const app = buildApp(deps);
    t.after(() => app.close());
    const result = await app.inject({ method: 'POST', url: '/api/guide', payload: req });
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(calls.length, 1);
    // 仅还原 v4 的上下文标签和归档日的动态截止时间，其余原文、事实列表、知识提示逐字比对。
    const archivedInput = calls[0]
      .replace('行动规划周期（仅供安排下一步，不代表事件日期）', '时间尺度')
      .replace(/行动应在 [^ ]+ 前完成/, '行动应在 2026-12-20T15:59:59.999Z 前完成');
    assert.equal(createHash('sha256').update(archivedInput).digest('hex'), sample.userSHA);
    const res = result.json<GuideResponse>();
    assert.equal(res.meta.mode, 'llm');
    assert.equal(res.meta.promptVersion, GUIDE_PROMPT_VERSION);
    if (sample.question.includes('公众号') || sample.question.includes('读书会')) {
      assert.equal(res.meta.actionCheck, 'verify');
      assert.match(res.analysis.restatement, /暂停/);
    } else {
      assert.equal(res.analysis.restatement, sample.reply.analysis.restatement);
    }
  });
}

test('v6 的主判断允许直接写待确认条件，引用用户原话不依赖事实栏非空', () => {
  assert.match(system, /列表只限制此栏.*不得否认或再列为未知/);
  assert.match(system, /可直接复用一项未知条件.*保留否定、猜测和疑问/);
  assert.match(system, /不必制造对立/);
  const { principal } = example.analysis.contradiction;
  assert.deepEqual(example.analysis.evidenceLedger.verifiedFacts, []);
  assert.ok(rehearsal.userQuestion?.includes('没人回') && principal.why.includes('没人回'));
  assert.match(principal.statement, /由谁演示还不清楚/);
});

test('带时间或次数的问句不能单独充当引用依据，伪造为事实仍会被拦截', () => {
  for (const q of ['搭档昨天看过剪辑版吗？', '这周读书会能用教室吗?', '我连续两次都答错了吗？', '搭档昨天看过剪辑版吗']) {
    const req = request(q);
    const res = buildRuleOnlyGuide(req, { promptVersion: GUIDE_PROMPT_VERSION, model: 'rule-only' });
    assert.equal(res.analysis.evidenceLedger.verifiedFacts.length, 0);
    assert.deepEqual(res.analysis.evidenceLedger.inferences, []);
    res.analysis.evidenceLedger.verifiedFacts.push({ text: q.replace(/[？?]$/, ''), source: 'user-stated' });
    assert.ok(validateGuide(res, req).some(v => v.rule === 'FACT_SOURCE' && v.blocking));
  }
});

// 对照真实接口的规则输出及送入模型的输入，不以夹具代替模型效果。
for (const [topic, a, b, detail] of [
  ['播客', '我录了一期双人播客，搭档看过剪辑版没说话。我能把它上架吗？',
    '我录了一期双人播客，搭档没说话。我能把它上架吗？', '看过剪辑版'],
  ['活动日期', '读书会定在下周三。楼上有间大教室看起来空着。我可以直接通知大家换到楼上吗？',
    '读书会报名人数比预想的多，楼上有间大教室看起来空着。我可以直接通知大家换到楼上吗？', '下周三'],
  ['判断与疑问', '我连续两次模考的听力分数都降了。我已经认定自己不适合学外语。',
    '我连续两次模考的听力分数都降了，是不是我根本不适合学外语？', '已经认定'],
]) {
  test('POST /api/guide 规则路径保留原文，不擅自补充' + topic, async (t) => {
    const { calls, deps } = fixture();
    const app = buildApp(deps);
    t.after(() => app.close());
    for (const q of [a, b]) {
      const req = request(q);
      const { user } = buildGuidePrompt(req);
      assert.ok(user.includes(q));
      assert.equal(user.includes(detail), q === a);
      assert.match(user, /仅供安排下一步，不代表事件日期/);
      const response = await app.inject({
        method: 'POST', url: '/api/guide', payload: { ...req, options: { mode: 'rule-only' } },
      });
      assert.equal(response.statusCode, 200, response.body);
      const res = response.json<GuideResponse>();
      assert.equal(res.meta.mode, 'rule-only');
      assert.deepEqual(validateGuide(res, req).filter(v => v.blocking), []);
      // 在门槛之前验证 v6 原句和疑问保真，另检查最终展示的核实提示。
      const rawRule = buildRuleOnlyGuide(req, { promptVersion: GUIDE_PROMPT_VERSION, model: 'rule-only' });
      if (topic === '判断与疑问') assert.deepEqual(res.analysis, rawRule.analysis);
      else {
        assert.equal(res.meta.actionCheck, 'verify');
        assert.match(res.actionPlan.mainAction.what, /先核实/);
      }
      const { contradiction, evidenceLedger, restatement } = rawRule.analysis;
      assert.ok(restatement.includes(q));
      assert.equal(JSON.stringify(rawRule.analysis).includes(detail), q === a);
      assert.doesNotMatch(JSON.stringify(contradiction), /想尽快|你没问过|跳到|直接当成/);
      const quote = contradiction.principal.why.match(/“(.+)”/)?.[1];
      assert.ok(quote && q.includes(quote));
      if (topic === '播客') {
        assert.deepEqual(evidenceLedger.verifiedFacts, []);
        assert.deepEqual(evidenceLedger.inferences, []);
      }
      if (topic === '判断与疑问') {
        if (q === b) assert.equal(quote, '我连续两次模考的听力分数都降了');
        assert.deepEqual(evidenceLedger.verifiedFacts.map(f => f.text), ['我连续两次模考的听力分数都降了']);
      }
    }
    assert.equal(calls.length, 0);
  });
}
