
/**
 * 行动引导 —— 方法论说明（面向用户展示的安全出口）
 *
 * 这是全模块**唯一**允许把经典原文送到用户眼前的地方。
 * 理由：validate.ts 的 S9 只扫描行动方案文本（mainAction / deferred /
 * stopCondition 等），方法论说明不在扫描范围内，所以只要满足下面三条就能安全出境：
 *
 *  1. 只取 surface === 'explain' 的条目（'cite' 只进论文，'exclude' 产品内禁用）；
 *  2. 每条必须与 relevance 成对出现——裸贴语录等于把经典当建议背书（05 文档 R2）；
 *  3. 最多 2 条，数量一多就变成堆砌，反而消解了「只说一句」的力度。
 */

import type { ContradictionNature, GuideRequest, MethodologyNote } from './types';
import type { Citation } from './knowledge/citations';
import { CITATIONS } from './knowledge/citations';
import { selectMethodologies, signalsFromRequest } from './knowledge/select';
import type { Methodology } from './knowledge/methodologies';

export type { MethodologyNote };

/** 方法论文档允许展示的最大条数 */
export const MAX_METHODOLOGY_NOTES = 2;

function toNote(c: Citation): MethodologyNote {
  return {
    citationId: c.id,
    text: c.text,
    work: c.work,
    year: c.year,
    url: c.url,
    explain: c.relevance,
    context: c.context,
  };
}

/** Display only quotes attached to the same methods selected for this request. */
export function buildMethodologyNotes(
  req: GuideRequest,
  _nature?: ContradictionNature,
  methods: Methodology[] = selectMethodologies(signalsFromRequest(req)),
): MethodologyNote[] {
  const candidates = [...new Set(methods.flatMap((method) => method.citations))]
    .map((id) => CITATIONS.find((citation) => citation.id === id && citation.surface === 'explain'))
    .filter((citation): citation is Citation => citation !== undefined);
  const first = candidates[0];
  if (!first) return [];
  const second = candidates.find((citation) => citation.work !== first.work) ?? candidates[1];
  return (second ? [first, second] : [first]).map(toNote);
}
