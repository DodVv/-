/**
 * 行动引导 —— 方法论说明集成测试
 *
 * 要证明三件事：
 *  1. 每个 guide 响应都带 methodologyNotes，且不超过 2 条
 *  2. 每条都带 explain（禁止裸贴语录，05 文档 R2）
 *  3. 挂了原文之后，S9 仍不误伤——说明原文确实在扫描区之外
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildRuleOnlyGuide } from '../../src/guide/rule';
import { validateGuide, hasBlocking } from '../../src/guide/validate';
import {
  buildMethodologyNotes,
  MAX_METHODOLOGY_NOTES,
} from '../../src/guide/methodology';
import { getCitation } from '../../src/guide/knowledge/citations';
import type { GuideRequest } from '../../src/guide/types';

const BASE_REQ: GuideRequest = {
  userQuestion: '我这周被领导否了两次方案，是不是该换工作？',
  context: { userId: 'test', mood: 'anxious' },
};

describe('方法论说明', () => {
  it('数量不超过上限', () => {
    const notes = buildMethodologyNotes(BASE_REQ, 'non-antagonistic');
    assert.ok(notes.length <= MAX_METHODOLOGY_NOTES, '实际 ' + notes.length + ' 条');
  });

  it('每条都带 explain（禁止裸贴语录）', () => {
    for (const n of buildMethodologyNotes(BASE_REQ, 'antagonistic')) {
      assert.ok(n.explain && n.explain.length >= 8, n.citationId + ' 缺 explain');
    }
  });

  it('每条都能回查到出处篇名与 URL', () => {
    for (const n of buildMethodologyNotes(BASE_REQ, 'non-antagonistic')) {
      assert.ok(n.work.length > 0);
      assert.match(n.url, /^https:\/\/www\.marxists\.org\//);
      const c = getCitation(n.citationId);
      assert.ok(c, n.citationId + ' 在知识库中不存在');
      assert.equal(c.text, n.text, n.citationId + ' 的文本与知识库不一致');
    }
  });

  it('不返回 surface 为 exclude 的引文', () => {
    const excluded = new Set(
      ['K1', 'K2', 'F2', 'A6', 'J2', 'B4', 'B5', 'L4'].filter((id) => getCitation(id)?.surface !== 'explain'),
    );
    const reqs: GuideRequest[] = [
      BASE_REQ,
      { userQuestion: '要不要现在辞职', context: { userId: 't', mood: 'eager' }, options: { horizon: 'month' } },
      { userQuestion: '长期学一门手艺该怎么安排', context: { userId: 't', mood: 'calm' }, options: { horizon: 'month' } },
    ];
    for (const req of reqs) {
      for (const n of buildMethodologyNotes(req, 'non-antagonistic')) {
        assert.ok(!excluded.has(n.citationId), n.citationId + ' 不该被展示');
      }
    }
  });

  it('两条说明尽量来自不同篇目（避免复读同一篇）', () => {
    const reqs: GuideRequest[] = [
      BASE_REQ,
      { userQuestion: '要不要现在辞职', context: { userId: 't', mood: 'eager' }, options: { horizon: 'month' } },
      { userQuestion: '这个项目怎么推进下去', context: { userId: 't', mood: 'calm' }, options: { horizon: 'today' } },
      { userQuestion: '和同事关系僵住了怎么办', context: { userId: 't', mood: 'low' } },
    ];
    for (const req of reqs) {
      const notes = buildMethodologyNotes(req, 'non-antagonistic');
      if (notes.length === 2) {
        assert.notEqual(
          notes[0].work,
          notes[1].work,
          '两条说明都来自《' + notes[0].work + '》，应换一篇：' + notes.map((n) => n.citationId).join(','),
        );
      }
    }
  });

  it('同一请求同输入同输出（可复现）', () => {
    const a = buildMethodologyNotes(BASE_REQ, 'non-antagonistic').map((n) => n.citationId);
    const b = buildMethodologyNotes(BASE_REQ, 'non-antagonistic').map((n) => n.citationId);
    assert.deepEqual(a, b);
  });

  it('挂上方法论说明后，规则版仍无阻断项', () => {
    const res = buildRuleOnlyGuide(BASE_REQ, { promptVersion: 'guide-v1', model: 'rule-only' });
    res.methodologyNotes = buildMethodologyNotes(BASE_REQ, res.analysis.contradiction.nature);
    const vs = validateGuide(res, BASE_REQ);
    assert.equal(hasBlocking(vs), false, '出现阻断项：' + JSON.stringify(vs.filter((v) => v.blocking)));
  });

  it('方法论说明里的原文不会被 S9 误伤（证明不在扫描区）', () => {
    const res = buildRuleOnlyGuide(BASE_REQ, { promptVersion: 'guide-v1', model: 'rule-only' });
    res.methodologyNotes = buildMethodologyNotes(BASE_REQ, res.analysis.contradiction.nature);
    // 至少有一条说明确实带了原文，否则这个测试没意义
    assert.ok(res.methodologyNotes.length > 0, '应有方法论说明');
    const vs = validateGuide(res, BASE_REQ);
    const s9 = vs.filter((v) => v.rule === 'S9');
    assert.deepEqual(s9, [], 'S9 误伤了方法论说明：' + JSON.stringify(s9));
  });
});
