import { createHash, randomUUID } from 'node:crypto';
import type { LiuyaoChart } from '../../lib/liuyao/types';
import type { AppConfig } from '../config';
import type { DivineInterpretationRecord, Repo } from '../repo/types';
import type { LlmClient, LlmUsage } from './llm';

export const DIVINE_PROMPT_VERSION = 'liuyao-interpret-v1';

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
    '你是一位精通《增删卜易》《卜筮正宗》京房六爻纳甲体系的传统术数文化科普讲解者。',
    '【严格约束】',
    '1. 所有卦象判断必须严格依据下方给定的「本卦、变卦、六爻装卦与规则骨架」，绝对禁止编造不存在的动爻、世应、伏神或干支。',
    '2. 规则引擎已给出趋势标签与重点条目，你的职责是把确定性规则用清晰、平实的现代汉语组织成文化科普解读，不可推翻客观卦象。',
    '3. 不得使用「必然」「一定会」「绝对」等绝对化词汇；不得给出医疗诊断、投资买卖、赌博或替代用户作人生决策的指令。',
    '4. 请分三段输出：① 卦象总览与世应格局；② 用神、动爻与月日旺衰分析；③ 理性应对思路（可供用户进一步拆解为现实行动）。',
  ].join('\n');

  const user = [
    `所问事项：${chart.question}`,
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

export interface DivineInterpretResult {
  divineHash: string;
  text: string;
  basis: DivineInterpretBasis;
  /** 可直接传给 server-chart POST /api/guide 的 divinationHypothesis 骨架 */
  guideSeed: {
    branch: 'divine';
    statement: string;
    structuredHint: {
      hexagram: string;
    };
  };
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
  const basis: DivineInterpretBasis = {
    benGuaName: chart.benGua.name,
    bianGuaName: chart.bianGua?.name ?? null,
    palace: `${chart.benGua.palaceName}·${chart.benGua.rank}`,
    shiPosition: chart.benGua.shiPosition,
    yingPosition: chart.benGua.yingPosition,
    monthBranch: chart.calendar.monthBranch,
    dayGanZhi: `${chart.calendar.dayStem}${chart.calendar.dayBranch}`,
    xunKong: chart.calendar.xunKong,
    movingPositions: chart.analysis.movingPositions,
    recommendedYongShen: chart.analysis.recommendedYongShen,
    trendTag: chart.analysis.trendTag,
    highlights: chart.analysis.highlights,
  };

  const hexagramSummary = chart.bianGua
    ? `${chart.benGua.name}之${chart.bianGua.name}`
    : chart.benGua.name;

  if (deps.config.interpretCache && !deps.refresh) {
    const cached = await deps.repo.getInterpretation(hash, deps.llm.model, DIVINE_PROMPT_VERSION);
    if (cached) {
      return {
        divineHash: hash,
        text: cached.text,
        basis,
        guideSeed: {
          branch: 'divine',
          statement: cached.text,
          structuredHint: { hexagram: hexagramSummary },
        },
        cached: true,
        model: cached.model,
        promptVersion: cached.promptVersion,
        createdAt: cached.createdAt,
      };
    }
  }

  const prompt = buildDivinePrompt(chart);
  const completion = await deps.llm.complete([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.user },
  ]);

  const record: DivineInterpretationRecord = {
    id: randomUUID(),
    divineHash: hash,
    model: deps.llm.model,
    promptVersion: DIVINE_PROMPT_VERSION,
    text: completion.text,
    createdAt: new Date().toISOString(),
  };
  await deps.repo.saveInterpretation(record);

  return {
    divineHash: hash,
    text: record.text,
    basis,
    guideSeed: {
      branch: 'divine',
      statement: record.text,
      structuredHint: { hexagram: hexagramSummary },
    },
    cached: false,
    model: record.model,
    promptVersion: record.promptVersion,
    usage: completion.usage,
    createdAt: record.createdAt,
  };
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
