/**
 * 行动引导 —— 知识库测试
 *
 * 三件事必须自动化验证：
 *  1. 知识库自身自洽（引文都在、方法论都挂了引文、可展示的都有 context 与 relevance）
 *  2. 检索可用且结果稳定（同输入同输出，标签与关键词都能召回）
 *  3. 注入 prompt 的提示块**不含原文引文标记**——否则模型抄进 mainAction 会触发 S9
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CITATIONS, getCitation, citationsBySurface } from '../../src/guide/knowledge/citations';
import { METHODOLOGIES, getMethodology } from '../../src/guide/knowledge/methodologies';
import {
  auditKnowledgeBase,
  buildMethodologyHint,
  methodologiesForCitation,
  select,
  selectCitations,
  selectMethodologies,
  signalsFromContradiction,
  signalsFromRequest,
} from '../../src/guide/knowledge/select';
import type { GuideRequest } from '../../src/guide/types';

/** validate.ts 里 S9 的引文标记，这里必须保持一致 */
const S9_MARKERS = ['——《', '—— 《', '《实践论》', '《矛盾论》', '《反对本本主义》', '《论持久战》'];

function hasS9Marker(text: string): boolean {
  return S9_MARKERS.some((m) => text.includes(m));
}

describe('知识库自洽性', () => {
  it('auditKnowledgeBase 不报任何问题', () => {
    const problems = auditKnowledgeBase();
    assert.deepEqual(problems, [], '知识库自洽性检查失败：' + JSON.stringify(problems));
  });

  it('引文编号唯一', () => {
    const ids = CITATIONS.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('方法论 key 唯一', () => {
    const keys = METHODOLOGIES.map((m) => m.key);
    assert.equal(new Set(keys).size, keys.length);
  });

  it('每条可展示引文都带 context 与 relevance（R2）', () => {
    for (const c of citationsBySurface('explain')) {
      assert.ok(c.context && c.context.length >= 8, '  ' + c.id + ' 缺 context');
      assert.ok(c.relevance && c.relevance.length >= 8, '  ' + c.id + ' 缺 relevance');
    }
  });

  it('每条引文都能反查到出处篇名与 URL（R3）', () => {
    for (const c of CITATIONS) {
      assert.ok(c.work.length > 0, c.id + ' 缺篇名');
      assert.match(c.year, /^\d{4}-\d{2}$/, c.id + ' 年份格式不对');
      assert.match(c.url, /^https:\/\/www\.marxists\.org\/chinese\/maozedong\//, c.id + ' URL 不是源站');
    }
  });

  it('surface 为 exclude 的引文不进入默认检索结果', () => {
    const excluded = CITATIONS.filter((c) => c.surface === 'exclude').map((c) => c.id);
    assert.ok(excluded.length > 0, '应至少有一条被排除的引文');
    const picked = selectCitations({ tags: ['sacrifice'], limit: 50 });
    for (const c of picked) {
      assert.ok(!excluded.includes(c.id), c.id + ' 不该被召回');
    }
  });
});

describe('检索可用性', () => {
  it('按标签能召回对应方法论', () => {
    const got = selectMethodologies({ tags: ['contradiction'], limit: 3 });
    assert.ok(got.length > 0, '标签 contradiction 应能召回方法论');
    assert.ok(got.some((m) => m.key === 'contradiction-analysis'));
  });

  it('按关键词能召回到目标方法论（标题命中权重更高）', () => {
    const got = selectMethodologies({ keywords: ['集中'], limit: 3 });
    assert.ok(got.length > 0);
    assert.equal(got[0].key, 'concentrate-forces');
  });

  it('阶段匹配优先', () => {
    const got = selectMethodologies({ stage: 'review', limit: 3 });
    assert.ok(got.length > 0);
    assert.equal(got[0].stage, 'review');
  });

  it('同输入同输出（可复现）', () => {
    const a = select({ tags: ['investigation', 'practice'], limit: 3 });
    const b = select({ tags: ['investigation', 'practice'], limit: 3 });
    assert.deepEqual(a.methodologies.map((m) => m.key), b.methodologies.map((m) => m.key));
    assert.deepEqual(a.citations.map((c) => c.id), b.citations.map((c) => c.id));
  });

  it('limit 生效', () => {
    assert.equal(selectMethodologies({ tags: ['investigation'], limit: 2 }).length, 2);
    assert.equal(selectCitations({ tags: ['contradiction'], limit: 2 }).length, 2);
  });

  it('无匹配信号时返回空数组而不是全量', () => {
    assert.deepEqual(selectMethodologies({}), []);
    assert.deepEqual(selectCitations({}), []);
  });

  it('signalsFromRequest 能按情绪与时间尺度产出标签', () => {
    const anxious: GuideRequest = {
      userQuestion: '这周被否了两次方案',
      context: { userId: 't', mood: 'anxious' },
      options: { horizon: 'month' },
    };
    const s = signalsFromRequest(anxious);
    const tags = s.tags ?? [];
    assert.ok(tags.includes('investigation'), '有问题应带 investigation');
    assert.ok(tags.includes('mass-line'), '焦虑应带 mass-line');
    assert.ok(tags.includes('protracted'), 'month 应带 protracted');
  });

  it('有历史时应带复盘标签', () => {
    const req: GuideRequest = {
      userQuestion: '上次的行动没做完',
      context: {
        userId: 't',
        historySummary: [{ guideId: 'g1', mainAction: '给领导发邮件', reviewResult: 'not-done' }],
      },
    };
    assert.ok((signalsFromRequest(req).tags ?? []).includes('review'));
  });

  it('signalsFromContradiction 按对抗性区分标签', () => {
    assert.ok((signalsFromContradiction('antagonistic').tags ?? []).includes('nature'));
    assert.ok((signalsFromContradiction('non-antagonistic').tags ?? []).includes('analysis'));
  });

  it('引文与方法论可双向反查', () => {
    const c = getCitation('G1');
    assert.ok(c, 'G1 应存在');
    const ms = methodologiesForCitation('G1');
    assert.ok(ms.some((m) => m.key === 'concentrate-forces'), 'G1 应反查到集中兵力');
    assert.ok(getMethodology('concentrate-forces')?.citations.includes('G1'));
  });
});

describe('注入 prompt 的安全性（S9 防线）', () => {
  it('方法论提示块不含任何引文标记', () => {
    const cases = [
      { tags: ['contradiction'] },
      { tags: ['concentrate', 'focus'] },
      { tags: ['practice', 'verify'] },
      { stage: 'planning' as const },
      { keywords: ['实践', '矛盾', '集中', '调查'] },
    ];
    for (const s of cases) {
      const hint = buildMethodologyHint(s);
      assert.ok(!hasS9Marker(hint), '提示块出现引文标记，会诱发 S9 阻断：' + hint.slice(0, 120));
    }
  });

  it('方法论提示块不含任何一条引文原文', () => {
    const hint = buildMethodologyHint({ tags: ['contradiction', 'concentrate', 'practice', 'investigation', 'tradeoff'], limit: 12 });
    for (const c of CITATIONS) {
      assert.ok(!hint.includes(c.text), c.id + ' 的原文泄漏进了 prompt 提示块');
    }
  });

  it('所有方法论 promptHint 自身不含引文标记', () => {
    for (const m of METHODOLOGIES) {
      assert.ok(!hasS9Marker(m.promptHint), m.key + ' 的 promptHint 含引文标记');
    }
  });

  it('空信号时提示块为空字符串', () => {
    assert.equal(buildMethodologyHint({}), '');
  });
});
