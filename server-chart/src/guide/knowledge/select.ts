/**
 * 行动引导 —— 知识库检索（标签 + 关键词过滤）
 *
 * 设计取舍：不引入向量库、不联网、无外部依赖。
 * 理由：本模块的判断由规则产出（见 rule.ts），知识库只负责「补一句方法论依据」，
 * 场景数量有限且标签体系稳定，关键词+标签过滤已足够，加 embedding 是新增基础设施与成本。
 *
 * 三条硬约束（对应 validate.ts 与 05 文档）：
 *  1. 检索结果不得进入 mainAction / successCriteria / stopCondition —— 那是 S9 拦截区。
 *  2. 任何面向用户展示的引文，必须与 relevance 成对出现，禁止裸贴语录。
 *  3. surface !== 'explain' 的引文不得进入任何面向用户的出口。
 */

import { CITATIONS, type Citation, type CitationSurface } from './citations';
import {
  METHODOLOGIES,
  type Methodology,
  type MethodStage,
} from './methodologies';
import type {
  ContradictionNature,
  GuideRequest,
  Horizon,
  Mood,
} from '../types';

/** 一次检索的输入信号：全部来自已校验的请求，不引入模型判断 */
export interface SelectionSignals {
  /** 流程阶段，决定优先召回哪类方法论 */
  stage?: MethodStage;
  /** 主题标签，例如 contradiction / concentrate / tradeoff */
  tags?: string[];
  /** 自由关键词，在 name/question/promptHint/text 中匹配 */
  keywords?: string[];
  /** 允许的展示面，默认只允许 explain */
  surfaces?: CitationSurface[];
  /** 最多返回几条 */
  limit?: number;
}

export interface SelectionResult {
  methodologies: Methodology[];
  citations: Citation[];
}

/** 把请求翻译成检索信号——纯规则，不含模型判断 */
export function signalsFromRequest(req: GuideRequest): SelectionSignals {
  const tags: string[] = [];
  const question = req.userQuestion ?? '';
  if (/沟通|室友|分摊|协商|意见|分工/.test(question)) tags.push('stakeholder', 'mass-line');
  if (/截止|交稿|论文|优先|排期|时间不够|安排/.test(question)) tags.push('priority', 'focus');
  if (/传言|预言|听说|真伪|证实|核实/.test(question)) tags.push('verify', 'hypothesis');
  if (/失败|复盘|试过|上一次|上次/.test(question)) tags.push('review', 'retrospective');
  const h = req.divinationHypothesis;

  // 有明确问题 → 需要先查事实
  if (req.userQuestion) {
    tags.push('investigation');
  }
  // 命理结论进来说明「假说—验证」链条在场
  if (h) {
    tags.push('practice', 'verify');
  }
  // 情绪低落/焦虑时优先稳住，不催决策
  const mood: Mood = req.context.mood ?? 'unknown';
  if (mood === 'anxious' || mood === 'low') {
    tags.push('mass-line');
  }
  // 长期问题 → 阶段判断
  const horizon: Horizon = req.options?.horizon ?? 'week';
  if (horizon === 'month') {
    tags.push('protracted', 'stage');
  }
  // 有历史 → 复盘
  if ((req.context.historySummary?.length ?? 0) > 0) {
    tags.push('review', 'self-criticism');
  }

  return { tags: dedupe(tags), surfaces: ['explain'], limit: 3 };
}

/** 根据主要矛盾的性质补充信号 */
export function signalsFromContradiction(nature: ContradictionNature): SelectionSignals {
  return {
    stage: 'analysis',
    tags: nature === 'antagonistic'
      ? ['contradiction', 'nature']
      : ['contradiction', 'analysis'],
    surfaces: ['explain'],
    limit: 2,
  };
}

function dedupe<T>(xs: T[]): T[] {
  return Array.from(new Set(xs));
}

function norm(s: string): string {
  return s.toLowerCase();
}

/** 标签得分：命中一个算一分 */
function tagScore(itemTags: readonly string[], want: readonly string[]): number {
  if (want.length === 0) return 0;
  const set = new Set(itemTags);
  let n = 0;
  for (const t of want) {
    if (set.has(t)) n += 1;
  }
  return n;
}

/** 关键词得分：在若干字段中出现即计分，标题命中权重更高 */
function keywordScore(
  keywords: readonly string[],
  fields: readonly string[],
  titleField?: string,
): number {
  if (keywords.length === 0) return 0;
  const body = fields.map(norm).join(' ');
  const title = titleField ? norm(titleField) : '';
  let n = 0;
  for (const kw of keywords) {
    const k = norm(kw.trim());
    if (!k) continue;
    if (title.includes(k)) n += 2;
    else if (body.includes(k)) n += 1;
  }
  return n;
}

/**
 * 检索方法论。
 * 排序规则：阶段匹配（+3）> 标签匹配（每个 +2）> 关键词匹配（每个 +1）。
 * 同分时保持 METHODOLOGIES 的声明顺序，保证结果稳定可复现。
 */
export function selectMethodologies(
  signals: SelectionSignals,
): Methodology[] {
  const { stage, tags = [], keywords = [], limit = 3 } = signals;

  const scored = METHODOLOGIES.map((m, index) => {
    let score = 0;
    if (stage && m.stage === stage) score += 3;
    score += tagScore(m.tags, tags) * 2;
    score += keywordScore(keywords, [m.name, m.question, m.promptHint, ...m.when], m.name);
    return { m, score, index };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => (b.score - a.score) || (a.index - b.index));

  return scored.slice(0, limit).map((x) => x.m);
}

/**
 * 检索引文。
 * 默认只召回 surface === 'explain' 的条目——'cite' 只进论文，'exclude' 产品内禁用。
 */
export function selectCitations(signals: SelectionSignals): Citation[] {
  const { tags = [], keywords = [], surfaces = ['explain'], limit = 3 } = signals;
  const allowed = new Set(surfaces);

  const scored = CITATIONS.map((c, index) => {
    // surface 是门槛不是加分项：不在允许面内直接排除，
    // 且在允许面内也必须靠标签/关键词命中才算召回——
    // 否则「无信号」会返回一堆不相关引文。
    if (!allowed.has(c.surface)) return { c, score: 0, index };
    let score = tagScore(c.tags, tags) * 2;
    score += keywordScore(keywords, [c.text, c.relevance, c.context, ...c.tags], c.text);
    return { c, score, index };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => (b.score - a.score) || (a.index - b.index));

  return scored.slice(0, limit).map((x) => x.c);
}

/** 一次拿全 */
export function select(signals: SelectionSignals): SelectionResult {
  return {
    methodologies: selectMethodologies(signals),
    citations: selectCitations(signals),
  };
}

/**
 * 生成可注入 prompt 的方法论提示块。
 *
 * 注意：这里刻意**只输出 promptHint，不输出原文**。
 * 原文一旦进 prompt，模型很可能把它原样写进 mainAction，触发 S9 阻断。
 * 需要原文的场合只有一处——结果页「方法论说明」折叠区，由前端用 citations.ts 自行渲染。
 */
export function buildMethodologyHint(signals: SelectionSignals): string {
  const picked = selectMethodologies(signals);
  if (picked.length === 0) return '';
  const lines = picked.map((m, i) => (i + 1) + '. ' + m.name + '：' + m.promptHint);
  return ['【本次可用的方法论提示】（用于组织思路，不要把原文或引文写进行动方案）', ...lines].join('\n');
}

/** 反查：某条引文关联哪些方法论 */
export function methodologiesForCitation(citationId: string): Methodology[] {
  return METHODOLOGIES.filter((m) => m.citations.includes(citationId));
}

/** 校验知识库自洽性，供单测调用 */
export function auditKnowledgeBase(): string[] {
  const problems: string[] = [];
  const citeIds = new Set(CITATIONS.map((c) => c.id));

  for (const m of METHODOLOGIES) {
    for (const cid of m.citations) {
      if (!citeIds.has(cid)) {
        problems.push('方法论 ' + m.key + ' 引用了不存在的引文 ' + cid);
      }
    }
    if (m.citations.length === 0) {
      problems.push('方法论 ' + m.key + ' 没有挂任何引文');
    }
  }

  const used = new Set(METHODOLOGIES.flatMap((m) => m.citations));
  for (const c of CITATIONS) {
    if (c.surface === 'explain' && !used.has(c.id)) {
      problems.push('引文 ' + c.id + ' 标记为可展示，但没有任何方法论引用它');
    }
    if (!c.text || c.text.length < 6) {
      problems.push('引文 ' + c.id + ' 文本过短或为空');
    }
    if (!c.relevance || c.relevance.length < 8) {
      problems.push('引文 ' + c.id + ' 缺少关联说明（R2 要求）');
    }
    if (c.surface === 'explain' && !c.context) {
      problems.push('引文 ' + c.id + ' 可展示但缺少 context（R2 禁止断章取义）');
    }
  }
  return problems;
}
