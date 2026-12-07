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
import { buildRuleOnlyGuide } from '../../src/services/guide-rule';
import { validateGuide, hasBlocking, applyNonBlockingFixes } from '../../src/services/guide-validate';
import { parseGuideJson } from '../../src/services/guide-service';
import type { GuideRequest, GuideResponse } from '../../src/services/guide-types';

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
