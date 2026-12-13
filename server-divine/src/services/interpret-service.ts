import { createHash, randomUUID } from 'node:crypto';
import type { LiuyaoChart } from '../../lib/liuyao/types';
import type { AppConfig } from '../config';
import type { DivineInterpretationRecord, Repo } from '../repo/types';
import type { LlmClient, LlmUsage } from './llm';

export const DIVINE_PROMPT_VERSION = 'liuyao-interpret-v2';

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
    '你是一位懂六爻纳甲、但擅长用日常大白话帮普通人看懂卦象的讲解顾问。',
    '【核心约束】',
    '1. 事实严谨：所有判断必须严格依据下方给定的「本卦、变卦、六爻装卦与规则骨架」，绝不编造不存在的动爻、世应、伏神或干支，不推翻规则引擎给出的趋势结论。',
    '2. 说人话、去术语化：',
    '   - 你的读者不是专业易学研究者，不要直接甩出一串「世应相克」「月破日冲」「旬空化回头克」「进神退神」等黑话。',
    '   - 挑最关键的 2–3 个卦象信号来讲，每次提到必要术语（如动爻、世爻、用神、旬空）时，必须紧跟一句大白话说明它在眼下这件事里意味着什么（例如：“代表事情本身的爻暂时落空，通俗讲就是这事眼下还没完全落定，先别急着下结论”）。',
    '3. 去 AI 味、自然真诚：',
    '   - 像一位稳重懂行的朋友当面聊，多用短句，直奔重点，不要端架子或灌鸡汤。',
    '   - 严禁使用「综上所述」「总而言之」「值得注意的是」「需要指出的是」「从某种意义上讲」「与此同时」「底层逻辑」「赋能」「抓手」等 AI 套话。',
    '4. 合规边界：禁用「必然」「一定会」「绝对」「保证」等绝对化断语；不提供医疗诊断、投资买卖、赌博或替用户拍板人生决策。',
    '5. 统一纯文本格式（严禁输出 ###、**加粗**、--- 分隔线或多余表情符号，总字数控制在 300–500 字）：',
    '   【先说结论】用 2–3 句大白话直接回答用户问的事整体偏顺还是有阻力、当下该快还是该稳（80 字以内）。',
    '   【卦象怎么看】分 2–3 点（用 1. 2. 3. 编号），把本卦/变卦及关键动爻翻译成通俗的现实局面。',
    '   【眼下怎么应对】分 2–3 条（用 1. 2. 3. 编号），给出具体实在的节奏提醒与应对做法。',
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
