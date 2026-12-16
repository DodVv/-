import { createHash, randomUUID } from 'node:crypto';
import type { MeihuaChart } from '../../lib/meihua/types';
import type { AppConfig } from '../config';
import type { Repo } from '../repo/types';
import type { LlmClient, LlmUsage } from './llm';

export const MEIHUA_PROMPT_VERSION = 'meihua-interpret-v1';

export function meihuaHash(chart: MeihuaChart): string {
  const fp = {
    kind: 'meihua',
    question: chart.question,
    method: chart.method,
    waiYing: chart.waiYing ?? null,
    fourPillars: chart.calendar.fourPillars,
    benCode: chart.benGua.code,
    huCode: chart.huGua.code,
    bianCode: chart.bianGua.code,
    movingLine: chart.movingLine,
    tiKey: chart.tiTrigram.key,
    tiQiState: chart.analysis.tiQiState,
  };
  return createHash('sha256').update(JSON.stringify(fp)).digest('hex');
}

export function buildMeihuaPrompt(chart: MeihuaChart): { system: string; user: string } {
  const system = [
    '你是一位熟悉梅花易数的传统文化讲解者，请用自然、平实、普通人听得懂的日常中文，结合排盘里的体用生克、本互变三卦和万物类象来解读卦象。',
    '风格要求：像面对面聊天一样娓娓道来，不要堆砌晦涩古文和专业术语；提到卦名或体用关系时，立刻用大白话说明它在现实里意味着什么。',
    '严禁使用「总之」「综上所述」「值得注意的是」「作为一个AI」「从某种程度上说」等套话。',
    '请严格按以下四个纯文本小节输出，不要使用 Markdown 标题符号（#）或加粗星号（**），总字数控制在 420~650 字：',
    '【当下局势】结合本卦体用生克与卦气旺衰，说明眼前所处的状态与底气。',
    '【中间变数】结合互卦与万物类象，指出过程中容易出现的转折、助力或暗藏卡点。',
    '【走向与节点】结合变卦结局与应期提示，给出事情大致趋势和值得留意的时间/节奏窗口。',
    '【一条建议】给出 1~2 条贴合问题本身、具体可落地的日常观察或行动建议。',
    '边界要求：所有内容仅为传统文化参考，禁用「必然」「一定」「绝对」「保证」等断言；不提供医疗诊断、投资买卖、赌博或替人做决定的建议。',
  ].join('\n');

  const methodLabel =
    chart.method === 'time' ? '时间起卦' : chart.method === 'number' ? '数字起卦' : '汉字笔画起卦';

  const stageLines = chart.analysis.stages.map(
    (s) => `- ${s.stage}：${s.targetTrigramName}（${s.targetElement}）→ ${s.relation}（${s.verdict}），${s.summary}`,
  );

  const user = [
    `所问事项：${chart.question}`,
    `起卦方式：${methodLabel}（${chart.calculation.formulaSummary}）`,
    `起卦时间：${chart.calendar.solarText}（${chart.calendar.lunarText}，月建${chart.calendar.monthBranch}）`,
    `本卦：${chart.benGua.name}（上${chart.benGua.upper.name}${chart.benGua.upper.element} / 下${chart.benGua.lower.name}${chart.benGua.lower.element}，第${chart.movingLine}爻动）`,
    `体用划分：${chart.tiPosition === 'upper' ? '上卦为体、下卦为用' : '下卦为体、上卦为用'} —— 体卦「${chart.tiTrigram.name}」（${chart.tiTrigram.element}，${chart.tiTrigram.traits}）；用卦「${chart.yongTrigram.name}」（${chart.yongTrigram.element}，${chart.yongTrigram.traits}）`,
    `互卦：${chart.huGua.name}${chart.huFromBian ? '（乾坤无互，取变卦之互）' : ''}（上互${chart.huGua.upper.name}${chart.huGua.upper.element} / 下互${chart.huGua.lower.name}${chart.huGua.lower.element}）`,
    `变卦：${chart.bianGua.name}（上${chart.bianGua.upper.name}${chart.bianGua.upper.element} / 下${chart.bianGua.lower.name}${chart.bianGua.lower.element}）`,
    `体卦卦气：${chart.analysis.tiQiSummary}`,
    `总体走势：${chart.analysis.overallTrend}`,
    `应期与节奏参考：${chart.analysis.timingHint}`,
    chart.waiYing ? `现场外应：${chart.waiYing}` : '',
    '',
    '【体用三阶段生克链】',
    ...stageLines,
    '',
    '【关键万物类象参考】',
    `- 体卦${chart.tiTrigram.name}（${chart.tiTrigram.nature}/${chart.tiTrigram.direction}）：人物参考（${chart.tiTrigram.people}），器物场景（${chart.tiTrigram.objects}）`,
    `- 用卦${chart.yongTrigram.name}（${chart.yongTrigram.nature}/${chart.yongTrigram.direction}）：人物参考（${chart.yongTrigram.people}），器物场景（${chart.yongTrigram.objects}）`,
  ]
    .filter(Boolean)
    .join('\n');

  return { system, user };
}

function buildRuleFallbackText(chart: MeihuaChart): string {
  const ben = chart.analysis.stages[0];
  const huLower = chart.analysis.stages[1];
  const huUpper = chart.analysis.stages[2];
  const bian = chart.analysis.stages[3];
  return [
    `【当下局势】本次起得「${chart.benGua.name}」，${chart.tiPosition === 'upper' ? '上卦' : '下卦'}${chart.tiTrigram.name}（${chart.tiTrigram.element}）为自己，${chart.yongPosition === 'upper' ? '上卦' : '下卦'}${chart.yongTrigram.name}（${chart.yongTrigram.element}）为所问之事。眼下属于「${ben.relation}」的格局，${ben.summary}；同时${chart.analysis.tiQiSummary}。`,
    `【中间变数】过程看互卦「${chart.huGua.name}」${chart.huFromBian ? '（乾坤无互，取变卦之互）' : ''}，内部呈现${huLower.relation}、推进中呈现${huUpper.relation}。可多留意与「${chart.yongTrigram.objects}」或「${chart.yongTrigram.direction}」方向相关的沟通与细节。`,
    `【走向与节点】最终落到变卦「${chart.bianGua.name}」，呈现「${bian.relation}」（${bian.verdict}），整体属于「${chart.analysis.overallTrend}」。${chart.analysis.timingHint}`,
    `【一条建议】先把眼下最能自己掌控的一小步拆清楚并落到实处，不必急着一步到位；在关键节点前多核实一次对方真实预期，顺势调整节奏会更稳妥。`,
  ].join('\n\n');
}

export interface MeihuaInterpretResult {
  meihuaHash: string;
  cached: boolean;
  mode: 'llm' | 'rule-only';
  model: string;
  promptVersion: string;
  text: string;
  usage?: LlmUsage;
  basis: {
    benGuaName: string;
    huGuaName: string;
    bianGuaName: string;
    movingLine: number;
    tiTrigram: string;
    yongTrigram: string;
    tiQiState: string;
    overallTrend: string;
    timingHint: string;
  };
}

export async function interpretMeihua(
  chart: MeihuaChart,
  opts: { repo: Repo; llm: LlmClient; config: AppConfig; refresh?: boolean },
): Promise<MeihuaInterpretResult> {
  const hash = meihuaHash(chart);
  const basis = {
    benGuaName: chart.benGua.name,
    huGuaName: chart.huGua.name,
    bianGuaName: chart.bianGua.name,
    movingLine: chart.movingLine,
    tiTrigram: `${chart.tiTrigram.name}(${chart.tiTrigram.element})`,
    yongTrigram: `${chart.yongTrigram.name}(${chart.yongTrigram.element})`,
    tiQiState: chart.analysis.tiQiState,
    overallTrend: chart.analysis.overallTrend,
    timingHint: chart.analysis.timingHint,
  };

  if (!opts.refresh) {
    const cached = await opts.repo.getInterpretation(hash, opts.llm.model, MEIHUA_PROMPT_VERSION);
    if (cached) {
      return {
        meihuaHash: hash,
        cached: true,
        mode: cached.model === 'rule-only' ? 'rule-only' : 'llm',
        model: cached.model,
        promptVersion: cached.promptVersion,
        text: cached.text,
        basis,
      };
    }
  }

  if (opts.llm.mode !== 'deepseek') {
    return {
      meihuaHash: hash,
      cached: false,
      mode: 'rule-only',
      model: 'rule-only',
      promptVersion: MEIHUA_PROMPT_VERSION,
      text: buildRuleFallbackText(chart),
      basis,
    };
  }

  const prompt = buildMeihuaPrompt(chart);
  try {
    const res = await opts.llm.complete(
      [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
      {
        temperature: opts.config.llm.temperature,
        maxTokens: opts.config.llm.maxTokens,
      },
    );
    const cleanText = res.text.trim();
    if (!cleanText) {
      throw new Error('empty llm output');
    }
    await opts.repo.saveInterpretation({
      id: randomUUID(),
      divineHash: hash,
      model: res.model,
      promptVersion: MEIHUA_PROMPT_VERSION,
      text: cleanText,
      createdAt: new Date().toISOString(),
    });
    return {
      meihuaHash: hash,
      cached: false,
      mode: 'llm',
      model: res.model,
      promptVersion: MEIHUA_PROMPT_VERSION,
      text: cleanText,
      usage: res.usage,
      basis,
    };
  } catch {
    return {
      meihuaHash: hash,
      cached: false,
      mode: 'rule-only',
      model: 'rule-only',
      promptVersion: MEIHUA_PROMPT_VERSION,
      text: buildRuleFallbackText(chart),
      basis,
    };
  }
}
