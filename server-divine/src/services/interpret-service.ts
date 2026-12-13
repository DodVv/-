import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { LiuyaoChart } from '../../lib/liuyao/types';
import type { AppConfig } from '../config';
import type { DivineInterpretationRecord, Repo } from '../repo/types';
import type { LlmClient, LlmUsage } from './llm';

export const DIVINE_PROMPT_VERSION = 'liuyao-interpret-v4';

export function divineFingerprint(chart: LiuyaoChart): unknown {
  return {
    question: chart.question,
    method: chart.method,
    throws: chart.throws,
    fourPillars: chart.calendar.fourPillars,
    monthBranch: chart.calendar.monthBranch,
    dayStem: chart.calendar.dayStem,
    dayBranch: chart.calendar.dayBranch,
    monthElement: chart.calendar.monthElement,
    dayElement: chart.calendar.dayElement,
    trendTag: chart.analysis.trendTag,
    highlights: chart.analysis.highlights,
    benGua: chart.benGua.code,
    bianGua: chart.bianGua?.code ?? null,
  };
}

export function divineHash(chart: LiuyaoChart): string {
  return createHash('sha256').update(JSON.stringify(divineFingerprint(chart))).digest('hex');
}

function formatLinesText(chart: LiuyaoChart): string {
  // 传统展示自上爻（position=6）至初爻（position=1）
  return [...chart.lines]
    .reverse()
    .map((l) => {
      const symbol = l.yinYang === 1 ? '━━━' : '━ ━';
      const role = l.isShi ? '[世]' : l.isYing ? '[应]' : '    ';
      const move = l.isMoving ? ' ○动' : '    ';
      const status = l.statuses.length ? `（${l.statuses.join('、')}）` : '';
      const fu = l.fuShen ? `〔伏神：${l.fuShen.liuQin}${l.fuShen.stem}${l.fuShen.branch}〕` : '';
      const ch = l.changed
        ? ` → 变 ${l.changed.liuQin}${l.changed.ganZhi}（${l.changed.relationToOriginal}）`
        : '';
      return `${l.position}爻(${l.label}) ${l.liuShen} ${role} ${symbol}${move} ${l.liuQin}${l.ganZhi}(${l.element})${status}${fu}${ch}`;
    })
    .join('\n');
}

export function buildDivinePrompt(chart: LiuyaoChart): { system: string; user: string } {
  const system = [
    '你是一位懂六爻纳甲的传统文化讲解者，用普通人听得懂的话解释卦象。',
    '只输出一个 JSON 对象，且只能有 chartFacts 和 commentary 两个键。不要加 Markdown 围栏或额外文字。',
    'chartFacts 逐项原样复制下方校验字段，保留 null、数字和数组的原始类型。静卦的 movingPositions 原样保留为 []，不补动爻。',
    '盘面信息只写在 chartFacts。commentary 不复述卦名、爻位、世应、盘面术语或这些说法的变体。',
    'commentary 不超过 600 字，用日常短句写一个可以观察的假设和一个核实动作。按「如果……，先核实……，再……」组织，不编造用户的现实情况，也不作确定预测。',
    'commentary 正例：如果项目刚开始就卡住，先向负责人确认哪一步的交付要求没对齐，再决定改哪一处。只参考写法，根据本次问题另写，不照抄示例情节。',
    '把卦象作为传统文化参考。禁用「必然」「一定会」「绝对」「保证」等断言，不提供医疗诊断、投资买卖、赌博或替人拍板的建议。',
  ].join('\n');

  const user = [
    `所问事项：${chart.question}`,
    `校验字段（chartFacts）：${JSON.stringify(chartFacts(chart))}`,
    `起卦方式：${chart.method === 'time' ? '时间起卦' : '手摇铜钱起卦'}`,
    `起卦历法：${chart.calendar.solarText}（${chart.calendar.lunarText}）`,
    `四柱与旬空：${chart.calendar.fourPillars.year}年 ${chart.calendar.fourPillars.month}月 ${chart.calendar.fourPillars.day}日 ${chart.calendar.fourPillars.hour}时（日旬空：${chart.calendar.xunKong.join('')}）`,
    `本卦：${chart.benGua.name}（${chart.benGua.palaceName}·${chart.benGua.palaceElement}·${chart.benGua.rank}，世在${chart.benGua.shiPosition}爻、应在${chart.benGua.yingPosition}爻）`,
    `变卦：${chart.bianGua ? `${chart.bianGua.name}（${chart.bianGua.palaceName}·${chart.bianGua.rank}）` : '无动爻（六爻皆静）'}`,
    '',
    '【六爻完整装卦（自上爻至初爻）】',
    formatLinesText(chart),
    '',
    '【确定性规则骨架（不可违背）】',
    `- 推荐用神方向：${chart.analysis.recommendedYongShen.join('、')}`,
    `- 规则趋势标签：${chart.analysis.trendTag}`,
    `- 缺漏六亲：${chart.analysis.missingLiuQin.length ? chart.analysis.missingLiuQin.join('、') : '无'}`,
    ...chart.analysis.highlights.map((h) => `- ${h}`),
  ].join('\n');

  return { system, user };
}

export interface DivineInterpretBasis {
  benGuaName: string;
  bianGuaName: string | null;
  palace: string;
  shiPosition: number;
  yingPosition: number;
  monthBranch: string;
  dayGanZhi: string;
  xunKong: [string, string];
  movingPositions: number[];
  recommendedYongShen: string[];
  trendTag: string;
  highlights: string[];
}

function chartFacts(chart: LiuyaoChart) {
  return {
    benGuaName: chart.benGua.name,
    bianGuaName: chart.bianGua?.name ?? null,
    shiPosition: chart.benGua.shiPosition,
    yingPosition: chart.benGua.yingPosition,
    movingPositions: chart.analysis.movingPositions,
  };
}

type ChartFacts = ReturnType<typeof chartFacts>;
type InterpretationMode = 'llm' | 'rule-only';

export type DivineFallbackReason = 'upstream-error' | 'invalid-json' | 'invalid-schema' | 'chart-mismatch' | 'invalid-commentary';

function checkedCommentary(text: string, facts: ChartFacts): { text: string } | { reason: DivineFallbackReason } {
  const json = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  let result: unknown;
  try {
    result = JSON.parse(json);
  } catch {
    return { reason: 'invalid-json' };
  }
  if (!result || typeof result !== 'object' || !('chartFacts' in result) || !('commentary' in result)
    || typeof result.commentary !== 'string') return { reason: 'invalid-schema' };
  const reported = result.chartFacts as Partial<ChartFacts> | null;
  if (!reported || typeof reported.benGuaName !== 'string'
    || (reported.bianGuaName !== null && typeof reported.bianGuaName !== 'string')
    || !Number.isInteger(reported.shiPosition) || !Number.isInteger(reported.yingPosition)
    || !Array.isArray(reported.movingPositions) || !reported.movingPositions.every(Number.isInteger)) {
    return { reason: 'invalid-schema' };
  }
  if (!isDeepStrictEqual(reported, facts)) return { reason: 'chart-mismatch' };
  const content = result.commentary.trim();
  const chartDetails = /本卦|变卦|动爻|世爻|应爻|[初上六九一二三四五1-6]爻|世应|伏神|用神|纳甲|干支|日辰|月建|旬空|必然|一定会|绝对/;
  if (!content || content.length > 600 || chartDetails.test(content)
    || content.includes(facts.benGuaName) || (facts.bianGuaName && content.includes(facts.bianGuaName))) {
    return { reason: 'invalid-commentary' };
  }
  return { text: content };
}

export interface DivineInterpretResult {
  divineHash: string;
  text: string;
  basis: DivineInterpretBasis;
  guideSeed: {
    branch: 'divine';
    statement: string;
    structuredHint: ChartFacts & { hexagram: string };
    source: {
      endpoint: '/api/divine/interpret';
      divineHash: string;
      promptVersion: string;
      model: string;
      mode: InterpretationMode;
    };
  };
  fallbackReason?: DivineFallbackReason;
  cached: boolean;
  model: string;
  promptVersion: string;
  usage?: LlmUsage;
  createdAt: string;
}

const inflightRequests = new Map<string, Promise<DivineInterpretResult>>();

async function doInterpretDivine(
  chart: LiuyaoChart,
  deps: { repo: Repo; llm: LlmClient; config: AppConfig; refresh?: boolean },
): Promise<DivineInterpretResult> {
  const hash = divineHash(chart);
  const facts = chartFacts(chart);
  const basis: DivineInterpretBasis = {
    ...facts,
    palace: `${chart.benGua.palaceName}·${chart.benGua.rank}`,
    monthBranch: chart.calendar.monthBranch,
    dayGanZhi: `${chart.calendar.dayStem}${chart.calendar.dayBranch}`,
    xunKong: chart.calendar.xunKong,
    recommendedYongShen: chart.analysis.recommendedYongShen,
    trendTag: chart.analysis.trendTag,
    highlights: chart.analysis.highlights,
  };
  const hexagram = facts.bianGuaName ? `${facts.benGuaName}之${facts.bianGuaName}` : facts.benGuaName;
  const movement = facts.movingPositions.length ? `动爻第${facts.movingPositions.join('、')}爻` : '六爻皆静';
  const statement = `本卦${facts.benGuaName}，${facts.bianGuaName ? `变卦${facts.bianGuaName}` : '无变卦'}，${movement}，世爻第${facts.shiPosition}爻，应爻第${facts.yingPosition}爻。仅作传统文化假说参考。`;
  const result = (
    text: string, mode: InterpretationMode, model: string, cached: boolean, createdAt: string, usage?: LlmUsage,
    fallbackReason?: DivineFallbackReason,
  ): DivineInterpretResult => ({
    divineHash: hash,
    text,
    basis,
    guideSeed: {
      branch: 'divine',
      statement,
      structuredHint: { hexagram, ...facts },
      source: { endpoint: '/api/divine/interpret', divineHash: hash, promptVersion: DIVINE_PROMPT_VERSION, model, mode },
    },
    cached,
    model,
    promptVersion: DIVINE_PROMPT_VERSION,
    createdAt,
    usage,
    fallbackReason,
  });
  const mode = deps.llm.mode === 'mock' ? 'rule-only' : 'llm';
  const cacheModel = mode === 'rule-only' ? 'rule-only' : deps.llm.model;
  if (deps.config.interpretCache && !deps.refresh) {
    const cached = await deps.repo.getInterpretation(hash, cacheModel, DIVINE_PROMPT_VERSION);
    if (cached) return result(cached.text, mode, cached.model, true, cached.createdAt);
  }

  const createdAt = new Date().toISOString();
  const ruleText = [statement, ...basis.highlights].join('\n');
  let text = ruleText;
  let usage: LlmUsage | undefined;
  const fallback = (reason: DivineFallbackReason) => result(ruleText, 'rule-only', 'rule-only', false, createdAt, undefined, reason);
  if (mode === 'llm') {
    const prompt = buildDivinePrompt(chart);
    try {
      const completion = await deps.llm.complete([
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ], { json: true });
      const commentary = checkedCommentary(completion.text, facts);
      if ('reason' in commentary) return fallback(commentary.reason);
      text = `${statement}\n\n${commentary.text}`;
      usage = completion.usage;
    } catch {
      return fallback('upstream-error');
    }
  }

  if (deps.config.interpretCache) {
    const record: DivineInterpretationRecord = {
      id: randomUUID(), divineHash: hash, model: cacheModel,
      promptVersion: DIVINE_PROMPT_VERSION, text, createdAt,
    };
    await deps.repo.saveInterpretation(record);
  }
  return result(text, mode, cacheModel, false, createdAt, usage);

}

export async function interpretDivine(
  chart: LiuyaoChart,
  deps: { repo: Repo; llm: LlmClient; config: AppConfig; refresh?: boolean },
): Promise<DivineInterpretResult> {
  const key = `${divineHash(chart)}:${deps.llm.model}:${DIVINE_PROMPT_VERSION}`;
  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const promise = doInterpretDivine(chart, deps);
  inflightRequests.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightRequests.delete(key);
  }
}
