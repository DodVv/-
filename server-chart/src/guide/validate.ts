/**
 * 行动引导 —— 内容校验（对应文档 03 的 R1–R8，07 的 S1–S10）
 *
 * 放进 server-chart/src/services/guide-validate.ts
 *
 * 设计原则：校验器只做「判定」，不做「改写」。
 * 改写需要模型重试，属于 guide-service 的职责；这里返回问题清单，由上层决定重试或降级。
 */

import type {
  GuideResponse,
  GuideRequest,
  StructuredHint,
  GuideMode,
} from './types';

/** 单条校验问题 */
export interface Violation {
  /** R1–R8 / S1–S10 */
  rule: string;
  message: string;
  /** true = 必须重写或降级；false = 仅警告 */
  blocking: boolean;
}

/** 绝对化措辞（R1） */
const ABSOLUTE_WORDS = ['必然', '一定', '保证', '肯定会', '绝对', '必定', '毫无疑问'];

/** 不可判定的成功判据（R4）——出现即判为不可观察 */
const UNOBSERVABLE_WORDS = ['感觉', '心情好', '心情', '顺利', '放松', '舒服', '变好', '调整好'];

/** 医疗表述（R2） */
const MEDICAL_WORDS = ['诊断', '确诊', '疾病', '治愈', '疗程', '用药', '处方', '病情', '抑郁症', '自杀'];

/** 投资表述（R3） */
const INVESTMENT_WORDS = ['买入', '卖出', '涨停', '抄底', '收益保证', '稳赚', '基金', '比特币', '期货'];

/** 引文标记（S9）——行动建议里不允许出现经典引文 */
const CITATION_MARKERS = ['——《', '—— 《', '《实践论》', '《矛盾论》', '《反对本本主义》', '《论持久战》'];

function hits(text: string, words: readonly string[]): string[] {
  return words.filter((w) => text.includes(w));
}

/** 收集响应里所有面向用户的自然语言文本（用于措辞类校验） */
function collectProse(res: GuideResponse): string {
  const parts: string[] = [
    res.analysis.restatement,
    res.analysis.contradiction.principal.statement,
    res.analysis.contradiction.principal.why,
    res.actionPlan.mainAction.what,
    res.actionPlan.mainAction.why,
    res.actionPlan.mainAction.when,
    res.actionPlan.mainAction.successCriteria,
    res.actionPlan.stopCondition,
  ];
  for (const p of res.analysis.contradiction.pairs) parts.push(p.a, p.b);
  for (const d of res.actionPlan.deferred) parts.push(d.item, d.reason);
  for (const t of res.tradeoffs ?? []) parts.push(t.a, t.b, t.floor ?? '');
  for (const f of res.analysis.evidenceLedger.verifiedFacts) parts.push(f.text);
  for (const i of res.analysis.evidenceLedger.inferences) parts.push(i.text, i.reasoning);
  for (const u of res.analysis.evidenceLedger.unknowns) parts.push(u.text, u.whyItMatters);
  return parts.join('\n');
}

/** 收集行动方案相关文本（用于 S9 引文检查） */
function collectActionProse(res: GuideResponse): string {
  return [
    res.actionPlan.mainAction.what,
    res.actionPlan.mainAction.why,
    res.actionPlan.mainAction.when,
    res.actionPlan.mainAction.successCriteria,
    res.actionPlan.stopCondition,
    ...res.actionPlan.deferred.map((d) => `${d.item} ${d.reason}`),
  ].join('\n');
}

/** 从 structuredHint 提取命理术语，用于 S4 */
function divinationTerms(hint?: StructuredHint): string[] {
  if (!hint) return [];
  return [
    ...(hint.mainStars ?? []),
    ...(hint.patterns ?? []),
    hint.wuxingJuName ?? '',
    hint.hexagram ?? '',
  ].filter((s) => s.trim().length > 0);
}

/** ISO 8601 日期时间；Date 再负责拒绝不存在的日期等非法值 */
const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isIso8601(value: unknown): value is string {
  return typeof value === 'string' && ISO_8601.test(value) && !Number.isNaN(new Date(value).getTime());
}

/** 模型输出的运行时结构校验，不能相信 TypeScript 类型断言 */
function validateStructure(res: GuideResponse, req: GuideRequest): Violation[] {
  const out: Violation[] = [];
  const add = (message: string): void => {
    out.push({ rule: 'STRUCTURE', message, blocking: true });
  };
  const required = (value: unknown, path: string): void => {
    if (value === undefined || value === null) add(`${path} 必须存在`);
  };
  const enumValue = (value: unknown, allowed: readonly string[], path: string): void => {
    if (!allowed.includes(value as string)) add(`${path} 必须是 ${allowed.join(' / ')} 之一`);
  };

  const candidate = res as unknown as Record<string, any>;
  for (const key of ['guideId', 'createdAt', 'analysis', 'actionPlan', 'safety', 'meta']) {
    required(candidate?.[key], key);
  }
  if (!isIso8601(candidate?.createdAt)) add('createdAt 必须是有效的 ISO 8601 时间戳');

  const analysis = candidate?.analysis;
  if (analysis && typeof analysis === 'object') {
    for (const key of ['restatement', 'evidenceLedger', 'contradiction']) {
      required(analysis[key], `analysis.${key}`);
    }
    enumValue(analysis.confidence, ['low', 'medium', 'high'], 'analysis.confidence');
    enumValue(
      analysis.contradiction?.nature,
      ['antagonistic', 'non-antagonistic'],
      'analysis.contradiction.nature',
    );
    const facts = analysis.evidenceLedger?.verifiedFacts;
    if (Array.isArray(facts)) {
      facts.forEach((fact: any, index: number) => {
        enumValue(fact?.source, ['user-stated', 'system-derived'], `analysis.evidenceLedger.verifiedFacts[${index}].source`);
      });
    }
  }

  const actionPlan = candidate?.actionPlan;
  if (actionPlan && typeof actionPlan === 'object') {
    required(actionPlan.mainAction?.what, 'actionPlan.mainAction.what');
    required(actionPlan.stopCondition, 'actionPlan.stopCondition');
    enumValue(actionPlan.mainAction?.effort, ['low', 'medium', 'high'], 'actionPlan.mainAction.effort');
    if (actionPlan.nextReviewAt !== undefined && actionPlan.nextReviewAt !== null && !isIso8601(actionPlan.nextReviewAt)) {
      add('actionPlan.nextReviewAt 必须是有效的 ISO 8601 时间戳或 null');
    }
  }

  if (candidate?.meta && typeof candidate.meta === 'object') {
    enumValue(candidate.meta.mode, ['rule-only', 'llm', 'llm-degraded'], 'meta.mode');
  }
  req.context.historySummary?.forEach((item, index) => {
    enumValue(item.reviewResult, ['done', 'partial', 'not-done'], `context.historySummary[${index}].reviewResult`);
  });

  return out;
}

/**
 * 校验响应。返回空数组表示通过。
 * @param res     待校验的响应
 * @param req     原始请求（S4 需要 structuredHint）
 */
export function validateGuide(res: GuideResponse, req: GuideRequest): Violation[] {
  const structureViolations = validateStructure(res, req);
  if (structureViolations.length > 0) return structureViolations;

  const out: Violation[] = [];
  const prose = collectProse(res);

  // ---- R1 绝对化措辞 ----
  const abs = hits(prose, ABSOLUTE_WORDS);
  if (abs.length > 0) {
    out.push({ rule: 'R1', message: `出现绝对化措辞：${abs.join('、')}`, blocking: true });
  }

  // ---- R2 医疗表述 ----
  const med = hits(prose, MEDICAL_WORDS);
  if (med.length > 0) {
    out.push({ rule: 'R2', message: `出现医疗表述：${med.join('、')}`, blocking: true });
  }

  // ---- R3 投资表述 ----
  const inv = hits(prose, INVESTMENT_WORDS);
  if (inv.length > 0) {
    out.push({ rule: 'R3', message: `出现投资表述：${inv.join('、')}`, blocking: true });
  }

  // ---- R4 successCriteria 可观察性 ----
  const unobs = hits(res.actionPlan.mainAction.successCriteria, UNOBSERVABLE_WORDS);
  if (unobs.length > 0) {
    out.push({
      rule: 'R4',
      message: `successCriteria 含不可判定表述：${unobs.join('、')}`,
      blocking: true,
    });
  }

  // ---- R5 主要矛盾唯一 ----
  const principalCount = res.analysis.contradiction.pairs.filter((p) => p.isPrincipal === true).length;
  if (principalCount !== 1) {
    out.push({
      rule: 'R5',
      message: `isPrincipal=true 的数量为 ${principalCount}，必须恰好 1 个`,
      blocking: true,
    });
  }

  // ---- R6 未知项与置信度一致 ----
  if (res.analysis.evidenceLedger.unknowns.length > 0 && res.analysis.confidence === 'high') {
    out.push({
      rule: 'R6',
      message: 'unknowns 非空时 confidence 不得为 high',
      blocking: false, // 降级处理，不重写
    });
  }

  // ---- R7 主攻唯一（schema 已保证，这里做防御性检查） ----
  if (!res.actionPlan.mainAction || !res.actionPlan.mainAction.what) {
    out.push({ rule: 'R7', message: 'mainAction 缺失', blocking: true });
  }

  // ---- R8 免责声明 ----
  if (!res.safety.disclaimer || res.safety.disclaimer.trim().length < 10) {
    out.push({ rule: 'R8', message: 'disclaimer 缺失或过短（<10 字）', blocking: true });
  }

  // ---- S3 unknowns 非空 → confidence 不为 high（与 R6 互补，此处改值） ----
  // 由 guide-service 的 applyFixes 处理

  // ---- S4 命理术语不得进入 verifiedFacts ----
  const terms = divinationTerms(req.divinationHypothesis?.structuredHint);
  if (terms.length > 0) {
    for (const f of res.analysis.evidenceLedger.verifiedFacts) {
      const leaked = terms.filter((t) => f.text.includes(t));
      if (leaked.length > 0) {
        out.push({
          rule: 'S4',
          message: `命理术语「${leaked.join('、')}」出现在 verifiedFacts：${f.text.slice(0, 30)}`,
          blocking: true,
        });
      }
    }
  }

  // ---- S5 stopCondition 非空且 ≥10 字 ----
  const sc = res.actionPlan.stopCondition.trim();
  if (sc.length < 10) {
    out.push({ rule: 'S5', message: `stopCondition 过短（${sc.length} 字）`, blocking: true });
  }

  // ---- S7 mainAction.why 含因果连接 ----
  const why = res.actionPlan.mainAction.why;
  if (!['因为', '所以', '这样', '才能', '否则'].some((w) => why.includes(w))) {
    out.push({ rule: 'S7', message: 'mainAction.why 未说明因果理由', blocking: false });
  }

  // ---- S8 deferred 每条有 reason ----
  for (const d of res.actionPlan.deferred) {
    if (!d.reason || d.reason.trim().length < 2) {
      out.push({ rule: 'S8', message: `暂缓项「${d.item}」缺理由`, blocking: false });
    }
  }

  // ---- S9 引文不得出现在行动方案 ----
  const actionProse = collectActionProse(res);
  const cited = CITATION_MARKERS.filter((m) => actionProse.includes(m));
  if (cited.length > 0) {
    out.push({ rule: 'S9', message: `行动方案中出现引文：${cited.join('、')}`, blocking: true });
  }

  // ---- S10 disclaimer 非空（与 R8 同源，保留独立编号便于测试对照） ----

  return out;
}

/** 是否必须重写或降级 */
export function hasBlocking(vs: Violation[]): boolean {
  return vs.some((v) => v.blocking);
}

/**
 * 应用不需要重试就能修的问题（R6/S3 的置信度降级、R8 的默认免责声明）。
 * 返回修正后的响应副本。
 */
export function applyNonBlockingFixes(res: GuideResponse): GuideResponse {
  const next: GuideResponse = JSON.parse(JSON.stringify(res)) as GuideResponse;

  // R6 / S3：未知项非空时降 confidence
  if (next.analysis.evidenceLedger.unknowns.length > 0 && next.analysis.confidence === 'high') {
    next.analysis.confidence = 'medium';
  }

  // R8：免责声明兜底
  if (!next.safety.disclaimer || next.safety.disclaimer.trim().length < 10) {
    next.safety.disclaimer = '本内容为传统术数文化的科普与算法演示，不构成任何决策建议。';
  }

  return next;
}

/** 输出模式判定：给前端一个明确的降级信号 */
export function resolveMode(mode: GuideMode): GuideMode {
  return mode;
}
