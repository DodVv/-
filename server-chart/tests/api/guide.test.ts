/**
 * 行动引导 —— 关键测试
 *
 * 放进 server-chart/tests/api/guide.test.ts
 *
 * 这些测试就是论文里「方法论约束可自动化验证」的证据。
 * 重点在 S4 / R5 / R4 三条一票否决项。
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildRuleOnlyGuide } from '../../src/guide/rule';
import { validateGuide, hasBlocking, applyNonBlockingFixes } from '../../src/guide/validate';
import { buildApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { MemoryRepo } from '../../src/repo/memory';
import { createLlm, type LlmClient } from '../../src/services/llm';
import { guideDay } from '../../src/guide/schedule';
import { buildMethodologyNotes } from '../../src/guide/methodology';
import { parseGuideJson } from '../../src/guide/service';
import type { GuideRequest, GuideResponse } from '../../src/guide/types';

const BASE_REQ: GuideRequest = {
  userQuestion: '我这周被领导否了两次方案，是不是该换工作？',
  context: { userId: 'test', mood: 'anxious' },
};

/** 拿一个必定通过校验的基准响应 */
function goodResponse(): GuideResponse {
  return buildRuleOnlyGuide(BASE_REQ, { promptVersion: 'guide-v1', model: 'rule-only' });
}

describe('规则版结构完整性', () => {
  it('必须通过全部 blocking 校验', () => {
    const res = goodResponse();
    const vs = validateGuide(res, BASE_REQ);
    const blocking = vs.filter((v) => v.blocking);
    assert.deepEqual(blocking, [], `规则版不该有阻断项，实际：${JSON.stringify(blocking)}`);
  });

  it('isPrincipal 恰好 1 个（S1 / R5）', () => {
    const res = goodResponse();
    const n = res.analysis.contradiction.pairs.filter((p) => p.isPrincipal === true).length;
    assert.equal(n, 1);
  });

  it('stopCondition 非空且 >=10 字（S5）', () => {
    const res = goodResponse();
    assert.ok(res.actionPlan.stopCondition.trim().length >= 10);
  });

  it('成功判据可观察（R4）', () => {
    const res = goodResponse();
    assert.doesNotThrow(() => {
      const vs = validateGuide(res, BASE_REQ).filter((v) => v.rule === 'R4');
      assert.equal(vs.length, 0);
    });
  });
});

describe('校验器能拦住违规（这是方法论工程化的核心证据）', () => {
  it('R1：绝对化措辞被抓', () => {
    const res = goodResponse();
    res.actionPlan.mainAction.why = '这样做必然有效，保证解决问题';
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R1' && v.blocking));
  });

  it('R4：不可判定的成功判据被抓', () => {
    const res = goodResponse();
    res.actionPlan.mainAction.successCriteria = '你会感觉好一些';
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R4' && v.blocking));
  });

  it('R5：两个主要矛盾被抓', () => {
    const res = goodResponse();
    res.analysis.contradiction.pairs = [
      { a: 'A', b: 'B', isPrincipal: true },
      { a: 'C', b: 'D', isPrincipal: true },
    ];
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R5' && v.blocking));
  });

  it('R5：零个主要矛盾也被抓', () => {
    const res = goodResponse();
    res.analysis.contradiction.pairs = [{ a: 'A', b: 'B', isPrincipal: false }];
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R5' && v.blocking));
  });

  it('R2：医疗表述被抓', () => {
    const res = goodResponse();
    res.actionPlan.mainAction.why = '先去医院确诊一下再说';
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R2' && v.blocking));
  });

  it('R3：投资表述被抓', () => {
    const res = goodResponse();
    res.actionPlan.mainAction.what = '把存款买入基金';
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'R3' && v.blocking));
  });

  it('S4：命理术语进入 verifiedFacts 被抓', () => {
    const req: GuideRequest = {
      ...BASE_REQ,
      divinationHypothesis: {
        branch: 'chart',
        statement: '命宫紫微独坐，主孤高',
        structuredHint: { mainStars: ['紫微'], patterns: ['紫府同宫'], wuxingJuName: '土五局' },
      },
    };
    const res = goodResponse();
    res.analysis.evidenceLedger.verifiedFacts.push({
      text: '命宫紫微独坐，主孤高',
      source: 'system-derived',
    });
    const vs = validateGuide(res, req);
    assert.ok(vs.some((v) => v.rule === 'S4' && v.blocking), '命理术语泄漏应被拦住');
  });

  it('S4：正常事实不会被误伤', () => {
    const req: GuideRequest = {
      ...BASE_REQ,
      divinationHypothesis: {
        branch: 'chart',
        statement: '命宫紫微独坐',
        structuredHint: { mainStars: ['紫微'] },
      },
    };
    const res = goodResponse();
    const vs = validateGuide(res, req).filter((v) => v.rule === 'S4');
    assert.equal(vs.length, 0, '用户自己的话含星曜名不该算泄漏（仅 structuredHint 词表匹配时需人工复核）');
  });

  it('S9：行动方案里出现引文被抓', () => {
    const res = goodResponse();
    res.actionPlan.mainAction.why = '所谓伤其十指不如断其一指——《中国革命战争的战略问题》';
    const vs = validateGuide(res, BASE_REQ);
    assert.ok(vs.some((v) => v.rule === 'S9' && v.blocking));
  });
});

describe('非阻断修正', () => {
  it('R6/S3：unknowns 非空时 high 降为 medium', () => {
    const res = goodResponse();
    // 规则版在信息充分时 unknowns 可能为空，这里显式构造一条，测的是校验逻辑而非规则版内容
    res.analysis.evidenceLedger.unknowns = [
      { text: '否定的具体理由未知', whyItMatters: '不同理由对应不同应对方式' },
    ];
    res.analysis.confidence = 'high';

    const fixed = applyNonBlockingFixes(res);
    assert.notEqual(fixed.analysis.confidence, 'high');
    assert.equal(fixed.analysis.confidence, 'medium');
  });

  it('R6/S3：unknowns 为空时 high 可以保留', () => {
    const res = goodResponse();
    res.analysis.evidenceLedger.unknowns = [];
    res.analysis.confidence = 'high';

    const fixed = applyNonBlockingFixes(res);
    assert.equal(fixed.analysis.confidence, 'high');
  });

  it('R8：免责声明缺失时补默认值', () => {
    const res = goodResponse();
    res.safety.disclaimer = '';
    const fixed = applyNonBlockingFixes(res);
    assert.ok(fixed.safety.disclaimer.length >= 10);
  });

  it('修正后仍不改变阻断判定', () => {
    const res = goodResponse();
    res.analysis.confidence = 'high';
    const fixed = applyNonBlockingFixes(res);
    assert.equal(hasBlocking(validateGuide(fixed, BASE_REQ)), false);
  });
});

describe('模型输出容错解析', () => {
  it('能剥掉 markdown 围栏', () => {
    const res = goodResponse();
    const wrapped = '```json\n' + JSON.stringify(res) + '\n```';
    const parsed = parseGuideJson(wrapped);
    assert.ok(parsed.actionPlan.mainAction.what.length > 0);
  });

  it('能处理前后有说明文字', () => {
    const res = goodResponse();
    const noisy = '好的，这是结果：\n' + JSON.stringify(res) + '\n希望有帮助。';
    const parsed = parseGuideJson(noisy);
    assert.ok(parsed.analysis.restatement.length > 0);
  });

  it('非法 JSON 抛 UpstreamError', () => {
    assert.throws(() => parseGuideJson('这不是 JSON'), /GUIDE_OUTPUT_INVALID|不是合法 JSON/);
  });
});

describe('降级保证', () => {
  it('规则版 mode 必须是 rule-only', () => {
    const res = goodResponse();
    assert.equal(res.meta.mode, 'rule-only');
  });

  it('规则版不依赖 LLM（无网络也能出结果）', () => {
    // buildRuleOnlyGuide 是纯函数，不接收 llm
    const a = buildRuleOnlyGuide(BASE_REQ, { promptVersion: 'guide-v1', model: 'rule-only' });
    const b = buildRuleOnlyGuide(BASE_REQ, { promptVersion: 'guide-v1', model: 'rule-only' });
    // 结构等价（guideId/时间不同）
    assert.deepEqual(a.analysis, b.analysis);
  });
});


describe('行动引导回归', () => {
  it('推测不进入用户陈述，模型也不能添加虚构陈述或无效行动字段', () => {
    const req = { ...BASE_REQ, userQuestion: '我猜昨天被拒绝是因为老板不喜欢我，该怎么办？' };
    const rule = buildRuleOnlyGuide(req, { promptVersion: 'test', model: 'rule-only' });
    assert.deepEqual(rule.analysis.evidenceLedger.verifiedFacts, []);

    const response = goodResponse();
    response.analysis.evidenceLedger.verifiedFacts.push({ text: '导师昨天拒绝延期', source: 'user-stated' });
    assert.ok(validateGuide(response, BASE_REQ).some((v) => v.rule === 'FACT_SOURCE'));
    response.actionPlan.mainAction.successCriteria = ' ';
    Object.assign(response.actionPlan.mainAction, { when: 42 });
    assert.ok(validateGuide(response, BASE_REQ).some((v) => v.rule === 'STRUCTURE'));
  });

  it('不同场景使用不同方法论引文，并按北京时间划分今日', () => {
    const notes = (userQuestion: string) =>
      buildMethodologyNotes({ ...BASE_REQ, context: { userId: 'test' }, userQuestion }).map((note) => note.citationId);
    assert.notDeepEqual(notes('室友不愿分摊电费，怎么沟通？'), notes('论文即将截止，怎么安排？'));
    assert.equal(guideDay(new Date('2026-01-01T17:00:00Z')).date, '2026-01-02');
    const today = buildRuleOnlyGuide({ ...BASE_REQ, options: { horizon: 'today' } }, { promptVersion: 'test', model: 'rule-only' });
    assert.equal(today.actionPlan.actionDueAt, new Date(guideDay(new Date(today.createdAt)).end).toISOString());
  });

  it('坏响应触发带原因的重试，结果可查当天待办和复盘后续', async () => {
    const config = loadConfig({});
    const sent: string[] = [];
    const malformed = goodResponse();
    malformed.actionPlan.mainAction.successCriteria = ' ';
    const valid = goodResponse();
    valid.actionPlan.nextReviewAt = '2000-01-01T00:00:00Z';
    const llm: LlmClient = {
      mode: 'deepseek',
      model: 'stub',
      async complete(messages, options) {
        assert.ok(options?.timeoutMs && options.timeoutMs <= 19_000);
        sent.push(messages[1].content);
        return { text: JSON.stringify(sent.length === 1 ? malformed : valid), model: 'stub' };
      },
    };
    const app = buildApp({ config, repo: new MemoryRepo(), llm });
    try {
      const headers = { [config.userIdHeader]: BASE_REQ.context.userId };
      const create = await app.inject({
        method: 'POST', url: '/api/guide', headers, payload: { ...BASE_REQ, options: { horizon: 'today' } },
      });
      assert.equal(create.statusCode, 200, create.body);
      const response = create.json<GuideResponse>();
      assert.equal(response.meta.mode, 'llm');
      assert.equal(sent.length, 2);
      assert.match(sent[1], /actionPlan 格式无效/);
      assert.ok(response.actionPlan.actionDueAt);
      assert.ok(response.actionPlan.nextReviewAt! > response.actionPlan.actionDueAt);

      const today = await app.inject({ method: 'GET', url: '/api/guide/today', headers });
      assert.equal(today.json().items[0].id, response.guideId);
      const review = await app.inject({
        method: 'POST', url: '/api/guide/review', headers,
        payload: { guideId: response.guideId, result: 'partial', note: '昨天只记录了 1 次反馈' },
      });
      assert.equal(review.statusCode, 200, review.body);
      const followup = await app.inject({
        method: 'POST', url: '/api/guide', headers,
        payload: {
          ...BASE_REQ,
          context: { ...BASE_REQ.context, historySummary: [review.json().followup] },
          options: { mode: 'rule-only' },
        },
      });
      assert.equal(followup.statusCode, 200, followup.body);
      const next = followup.json<GuideResponse>();
      assert.match(next.actionPlan.mainAction.what, /上次未完成/);
      assert.ok(next.analysis.evidenceLedger.verifiedFacts.some((fact) => fact.text === '昨天只记录了 1 次反馈'));
    } finally {
      await app.close();
    }
  });

  it('模型两次返回无效结构时，匿名请求仍获得可展示的规则版', async () => {
    const config = loadConfig({});
    const app = buildApp({
      config,
      repo: new MemoryRepo(),
      llm: { ...createLlm(config.llm), mode: 'deepseek', model: 'stub',
        async complete() { return { text: '{}', model: 'stub' }; } },
    });
    try {
      const result = await app.inject({ method: 'POST', url: '/api/guide', payload: BASE_REQ });
      assert.equal(result.statusCode, 200, result.body);
      const response = result.json<GuideResponse>();
      assert.equal(response.guideId, null);
      assert.equal(response.meta.mode, 'llm-degraded');
      assert.ok(response.actionPlan.mainAction.successCriteria);
    } finally {
      await app.close();
    }
  });
});

describe('解读带入问策', () => {
  for (const [branch, endpoint] of [
    ['divine', '/api/divine/meihua'],
    ['chart', '/api/chart/interpret'],
  ]) {
    it(endpoint + ' 的参考材料与原问题分开保存，详情只对本人可读', async () => {
      const config = loadConfig({ LLM_MODE: 'mock' });
      const app = buildApp({ config, repo: new MemoryRepo(), llm: createLlm(config.llm) });
      const headers = { [config.userIdHeader]: 'reader' };
      const ref = { branch, statement: '这是一条解读，仅作假说参考。', source: { endpoint } };
      const question = '校园展览怎么安排志愿者轮班？';
      try {
        const created = await app.inject({
          method: 'POST', url: '/api/guide', headers,
          payload: { context: { userId: 'reader' }, userQuestion: question, divinationHypothesis: ref },
        });
        assert.equal(created.statusCode, 200, created.body);
        assert.deepEqual(created.json().divinationReference, ref);
        const url = '/api/guide/' + created.json().guideId;
        const detail = await app.inject({ method: 'GET', url, headers });
        assert.equal(detail.json().originalQuestion, question);
        assert.deepEqual(detail.json().divinationReference, ref);
        assert.ok(!detail.json().analysis.evidenceLedger.verifiedFacts.some((f: { text: string }) => f.text.includes(ref.statement)));
        const other = await app.inject({ method: 'GET', url, headers: { [config.userIdHeader]: 'other' } });
        assert.equal(other.statusCode, 404);
      } finally {
        await app.close();
      }
    });
  }
});
