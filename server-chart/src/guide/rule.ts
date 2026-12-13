/**
 * 行动引导 —— 规则版（降级路径）
 *
 * 放进 server-chart/src/services/guide-rule.ts
 *
 * 这是「断网也能答辩」的保底实现。它不做生成，只做：
 *  1) 从输入里能确定地拆出的事实
 *  2) 明确的「信息不足」提示
 *  3) 一个永远可执行的下一步（补充信息）
 *
 * 规则版必须能通过和真实版同一套校验（R1–R8 / S1–S10），
 * 否则降级会返回非法结构。tests 里有一条专门用规则版跑校验。
 */

import { randomUUID } from 'node:crypto';
import { guideSchedule } from './schedule';
import type {
  GuideRequest,
  GuideResponse,
  FactItem,
  UnknownItem,
} from './types';

/**
 * 从一个中文句子里拆出「可核实的陈述」的极简规则。
 *
 * 判据：含具体数量/时间/原话引用的句子视为事实；含「总是」「从不」「一直」
 * 这类全称概括的降级为推断；其余一律进未知。
 *
 * 这不是 NLP，是保守的启发式——宁可选漏，不可选错。
 * 选漏的代价是「未知」多一条，选错的代价是把假说写成事实（S4 直接违规）。
 */
const FACT_MARKERS = [
  /这(?:周|周内|几天|个月|阵子)/,
  /昨(?:天|晚)/,
  /(?:\d+|[一二两三四五六七八九十]+)\s*(?:次|天|周|个月|小时|年)/,
  /被(?:否|骂|批评|拒绝|驳回)/,
  /说(?:了|过)/,
];

const OVERGENERAL_MARKERS = [/总是/, /从不/, /一直/, /永远/, /所有人/, /没人/];

function splitSentences(text: string): string[] {
  return text
    .split(/[。！？；\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

/** 从用户问题里抽事实 */
export function extractFacts(question: string): { facts: FactItem[]; inferred: string[] } {
  const facts: FactItem[] = [];
  const inferred: string[] = [];

  for (const sentence of splitSentences(question)) {
    // Only detach a trailing question. Keep qualifiers and reported speech with their claims.
    const s = sentence.replace(/[，,](?:我)?(?:是不是|要不要|该怎么办|怎么办|该怎么|怎么).*$/, '').trim();
    const over = OVERGENERAL_MARKERS.some((re) => re.test(s))
      || /猜|也许|可能|大概|怀疑|感觉|认为|推测|预言|占卜|卦象|命盘|如果|假如|是否|是不是|会不会|要不要|怎么办|该怎么/.test(s);
    const concrete = FACT_MARKERS.some((re) => re.test(s));
    if (concrete && !over) {
      facts.push({ text: s, source: 'user-stated' });
    } else if (over) {
      inferred.push(s);
    } else {
      // 中等：既不明显具体也不明显概括，保守放进推断（因为它是用户的表述判断）
      inferred.push(s);
    }
  }
  return { facts: facts.slice(0, 6), inferred: inferred.slice(0, 5) };
}

/** 组装 unknowns */
function buildUnknowns(req: GuideRequest, factCount: number): UnknownItem[] {
  const out: UnknownItem[] = [];

  if (factCount === 0) {
    out.push({
      text: '目前没有可核实的具体事实',
      whyItMatters: '没有事实支撑时，任何建议都可能是猜的，容易偏离你真实的处境',
    });
  }

  if (!req.divinationHypothesis?.topic && !req.userQuestion) {
    out.push({
      text: '不清楚你具体想解决哪一件事',
      whyItMatters: '问题越具体，分析才有落点',
    });
  }

  if (!req.context.mood || req.context.mood === 'unknown') {
    out.push({
      text: '你当前的情绪状态未知',
      whyItMatters: '焦虑与平静时适合的行动完全不同（前者宜先稳住，后者宜推进）',
    });
  }

  return out.slice(0, 4);
}

/** 正文复述 */
function buildRestatement(req: GuideRequest): string {
  const q = req.userQuestion?.trim();
  const h = req.divinationHypothesis;
  const statement = h?.statement?.trim();
  const hint = h?.structuredHint;
  const hintParts = [
    hint?.hexagram ? `卦名「${hint.hexagram}」` : '',
    hint?.mingGongBranch !== undefined ? `命宫地支 ${hint.mingGongBranch}` : '',
    hint?.wuxingJuName ? `五行局「${hint.wuxingJuName}」` : '',
    hint?.mainStars?.length ? `主星「${hint.mainStars.join('、')}」` : '',
    hint?.patterns?.length ? `格局「${hint.patterns.join('、')}」` : '',
  ].filter(Boolean);
  const hintText = hintParts.length > 0 ? `；结构化提示：${hintParts.join('，')}` : '';
  if (q && statement) return `我理解你要解决的是：${q}（同时你拿到了这条解读：「${statement.slice(0, 40)}」${hintText}，它们仅作假说参考）`;
  if (q) return `我理解你要解决的是：${q}`;
  if (statement) return `你拿到了一条解读：「${statement.slice(0, 60)}」${hintText}，我把它当作一个待验证的说法，先看它能落成什么行动。`;
  return '你还没有提供具体信息，我先给一个最小的下一步。';
}

/**
 * 生成规则版响应。
 * 保证：结构完整、通过 R1–R8 全部检查、S1（isPrincipal 恰好 1）。
 */
export function buildRuleOnlyGuide(
  req: GuideRequest,
  meta: { promptVersion: string; model: string; elapsedMs?: number },
): GuideResponse {
  const now = new Date();
  const horizon = req.options?.horizon ?? 'week';
  const when = { today: '今天内', week: '接下来七天内', month: '接下来三十天内' }[horizon];

  const { facts, inferred } = requestEvidence(req);
  const unknowns = buildUnknowns(req, facts.length);

  // 规则版恒为 1 个主要矛盾：事实不足 vs 想要结论
  const pairs = [
    { a: '想尽快得到一个明确建议', b: '手头可核实的事实还不够', isPrincipal: true },
  ];

  const hasEnough = facts.length > 0;

  const prior = req.context.historySummary?.[0];
  const mainAction = prior ? {
    what: prior.reviewResult === 'done'
      ? '记下上次行动中一项可以复用的做法及其适用条件'
      : '找出上次未完成的一步，记下妨碍它的一个具体条件',
    why: '因为先弄清上一次行动的条件，才能判断下一次该保留还是调整做法',
    when: `${when}，回顾上一次行动时`,
    successCriteria: '写下一项具体做法或障碍，并附上一条执行时的观察',
    effort: 'low' as const,
  } : hasEnough
    ? {
        what: '为你描述的那件事，补一句当事人的原话或一条可以查到的记录',
        why: '因为规则版只能做粗粒度判断，补一句原话就能让下一次分析有落点，否则建议只能停在泛泛层面',
        when: `${when}，趁记忆清楚的时候`,
        successCriteria: '你写下了至少一句可引用的原话或具体数字',
        effort: 'low' as const,
      }
    : {
        what: '用一句话补充「最近发生的、具体的、带时间或次数的一件事」',
        why: '因为现在没有任何可核实的事实，无法判断主要矛盾在哪，直接给建议等于猜',
        when: `${when}，用一句话记录`,
        successCriteria: '你写下的这句话里包含一个时间点或一个次数',
        effort: 'low' as const,
      };

  const res: GuideResponse = {
    guideId: randomUUID(),
    createdAt: now.toISOString(),
    analysis: {
      restatement: buildRestatement(req),
      evidenceLedger: {
        verifiedFacts: facts,
        inferences: inferred.map((text) => ({
          text,
          reasoning: '这是你的表述，但含概括性措辞，尚未核实到具体事实',
        })),
        unknowns,
      },
      contradiction: {
        pairs,
        principal: {
          statement: '「想尽快得到结论」与「可核实的事实不足」之间的矛盾',
          why: '解决了后者（补齐事实），前者才有依据；如果跳过补事实直接要结论，建议只能泛泛而谈，对下一次行动没有帮助',
          dominantSide: '可核实的事实不足（当前占支配地位）',
        },
        nature: 'non-antagonistic',
      },
      confidence: 'low',
    },
    actionPlan: {
      mainAction,
      deferred: [
        { item: '立刻做出重大决定', reason: '事实不足时做决定的代价最高，且难以撤回' },
        { item: '参考解读文本直接行动', reason: '解读属于待验证的说法，暂不作为行动依据' },
      ],
      stopCondition:
        '如果回忆不到关键细节，就先暂停判断，下次发生时再记录',
      ...guideSchedule(now, horizon),
    },
    tradeoffs: [
      {
        a: '快速给建议',
        b: '先确认事实',
        currentEmphasis: 'b',
        floor: '先核实最影响下一步的一项信息',
      },
    ],
    safety: {
      disclaimer: '本次为简化模式（未调用模型），仅提供结构化的思路梳理，不构成任何决策建议。',
      blockedTopics: [],
      absoluteWordingFree: true,
    },
    meta: {
      mode: 'rule-only',
      promptVersion: meta.promptVersion,
      model: meta.model,
      cacheHit: false,
      elapsedMs: meta.elapsedMs ?? 0,
    },
  };

  return res;
}

export function requestEvidence(req: GuideRequest): ReturnType<typeof extractFacts> {
  const inputs = [req.userQuestion, ...(req.context.historySummary?.map((item) => item.observation) ?? [])];
  const evidence = inputs.map((input) => extractFacts(input ?? ''));
  const hint = req.divinationHypothesis?.structuredHint;
  const names = [hint?.benGuaName, hint?.bianGuaName].filter((name): name is string => Boolean(name));
  const facts = new Map(evidence.flatMap((entry) => entry.facts)
    .filter((fact) => !names.some((name) => fact.text.includes(name)))
    .map((fact) => [fact.text, fact]));
  return {
    facts: [...facts.values()].slice(0, 6),
    inferred: [...new Set(evidence.flatMap((entry) => entry.inferred))].slice(0, 5),
  };
}
