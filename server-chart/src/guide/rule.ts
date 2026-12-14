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
 * 这类全称概括的降级为推断。未分类的原话不强行归类。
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

const TRAILING_QUESTION = /[，,](?:我)?(?:是不是|要不要|该怎么办|怎么办|该怎么|怎么).*$/;

function splitSentences(text: string): string[] {
  return text
    .split(/[。！；\n]|(?<=[？?])/u)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

/** 从用户问题里抽事实 */
export function extractFacts(question: string): { facts: FactItem[]; inferred: string[] } {
  const facts: FactItem[] = [];
  const inferred: string[] = [];

  for (const sentence of splitSentences(question)) {
    // Only detach a trailing question. Keep qualifiers and reported speech with their claims.
    const s = sentence.replace(TRAILING_QUESTION, '').trim();
    // 带日期、次数的问句也可能只是求证。保留在原文，不作为事实或推断。
    if (/[？?吗]$/.test(s)) continue;
    const over = OVERGENERAL_MARKERS.some((re) => re.test(s))
      || /猜|也许|可能|大概|怀疑|感觉|认为|推测|预言|占卜|卦象|命盘|如果|假如|是否|是不是|会不会|要不要|怎么办|该怎么/.test(s);
    const concrete = FACT_MARKERS.some((re) => re.test(s));
    if (concrete && !over) {
      facts.push({ text: s, source: 'user-stated' });
    } else if (over) {
      inferred.push(s);
    }
    // 未命中事实标记的普通原话仍在原问题或复盘中，不据此认定为推断。
  }
  return { facts: facts.slice(0, 6), inferred: inferred.slice(0, 5) };
}

/** 组装 unknowns */
function buildUnknowns(req: GuideRequest, factCount: number): UnknownItem[] {
  const out: UnknownItem[] = [];

  if (factCount === 0) {
    out.push({
      text: '哪条原话或记录能帮助判断下一步',
      whyItMatters: '有了具体依据，才能区分已经发生的事和还要核实的部分',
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

  // 仅引用用户文字，避免把提问解释成用户已经做出的判断。
  const prior = req.context.historySummary?.[0];
  const question = req.userQuestion?.trim();
  // 只在句号清楚分隔了背景和末尾问题时摘出背景，保留原话中的限定词。
  const boundary = question?.lastIndexOf('。') ?? -1;
  const background = question && boundary > 0 && /[？?]$/.test(question)
    ? question.slice(0, boundary) : question;
  // 只复用原文开头与事实栏逐字相符的分句，不截取推测、条件或引语中的片段。
  const lead = question?.replace(TRAILING_QUESTION, '').trim();
  const shortQuote = lead && facts.some(f => f.text === lead) ? lead : undefined;
  const hasContext = facts.length > 0 || background !== question;
  const basis = prior?.observation?.trim() || shortQuote || background;
  const focus = prior ? '上次行动中，哪个条件会影响这次的做法？'
    : hasContext ? '决定下一步之前，哪一点还需要核实？'
    : '最近发生的哪件具体事情最影响你的选择？';
  const pairs = [
    { a: prior ? '上次行动的结果' : '眼前的选择', b: focus, isPrincipal: true },
  ];

  const mainAction = prior ? {
    what: prior.reviewResult === 'done'
      ? '记下上次行动中一项可以复用的做法及其适用条件'
      : '找出上次未完成的一步，记下妨碍它的一个具体条件',
    why: '因为先弄清上一次行动的条件，才能判断下一次该保留还是调整做法',
    when: `${when}，回顾上一次行动时`,
    successCriteria: '写下一项具体做法或障碍，并附上一条执行时的观察',
    effort: 'low' as const,
  } : hasContext
    ? {
        what: '选出一个会改变决定的条件，对照原话或记录，写下能否确认',
        why: '因为先分清哪些有依据，才能知道下一步还要问什么',
        when: `${when}，趁记忆清楚的时候`,
        successCriteria: '写明核对结果和依据，查不到就标明尚未确认',
        effort: 'low' as const,
      }
    : {
        what: '用一句话补充「最近发生的、具体的、带时间或次数的一件事」',
        why: '因为把时间或次数记清楚，才能对照具体情况判断下一步',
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
          reasoning: '这段文字来自你的问题或复盘，需结合原文理解，不能直接当作结论',
        })),
        unknowns,
      },
      contradiction: {
        pairs,
        principal: {
          statement: focus,
          why: basis
            ? `你写的是“${basis}”，先对照实际发生的情况，再决定下一步。`
            : '解读只能提供假说，需要用现实中的情况来核对。',
          dominantSide: prior ? '上次行动的条件' : '能核对的具体情况',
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
