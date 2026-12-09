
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
import { select, signalsFromContradiction, signalsFromRequest } from './knowledge/select';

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

/**
 * 为一个请求挑选方法论说明。
 *
 * 选法是纯规则的：先按请求信号取候选，若已知主要矛盾性质再补一轮，
 * 去重后截到 MAX_METHODOLOGY_NOTES 条。不引入模型判断，保证可复现。
 */
export function buildMethodologyNotes(
  req: GuideRequest,
  nature?: ContradictionNature,
): MethodologyNote[] {
  const picked: Citation[] = [];
  const seen = new Set<string>();
  const usedWorks = new Set<string>();

  /**
   * 取候选并去重。
   * 优先挑「不同篇目」的引文——两条都出自同一篇（例如连着两条《反对本本主义》）
   * 会让折叠区看起来像复读，也削弱了「多角度解释」的价值。
   * 只有凑不满时才放宽篇目限制。
   */
  const push = (list: Citation[], enforceDiverseWork: boolean): void => {
    for (const c of list) {
      if (seen.has(c.id)) continue;
      if (enforceDiverseWork && usedWorks.has(c.work)) continue;
      seen.add(c.id);
      usedWorks.add(c.work);
      picked.push(c);
      if (picked.length >= MAX_METHODOLOGY_NOTES) return;
    }
  };

  push(select(signalsFromRequest(req)).citations, true);
  if (picked.length < MAX_METHODOLOGY_NOTES && nature) {
    push(select(signalsFromContradiction(nature)).citations, true);
  }
  // 放宽篇目限制补齐：宁可同篇，也不要少于预期的条数
  if (picked.length < MAX_METHODOLOGY_NOTES) {
    push(select(signalsFromRequest(req)).citations, false);
    if (nature) push(select(signalsFromContradiction(nature)).citations, false);
  }

  return picked.slice(0, MAX_METHODOLOGY_NOTES).map(toNote);
}
