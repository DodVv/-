import { createHash, randomUUID } from 'node:crypto';
import { TOPIC_LABEL, type TopicKey } from '../../lib/ziwei/db-analysis';
import { detectPatterns, type Pattern } from '../../lib/ziwei/patterns';
import type { ZiweiChart } from '../../lib/ziwei/types';
import type { AppConfig } from '../config';
import type { InterpretationRecord, Repo } from '../repo/types';
import type { LlmClient } from './llm';

export const PROMPT_VERSION = 'chart-interpret-v1';
export const TOPICS = Object.keys(TOPIC_LABEL) as TopicKey[];

const BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export function isTopic(value: string): value is TopicKey {
  return (TOPICS as string[]).includes(value);
}

/** 命盘指纹：只取会影响解读的字段，保证同一张盘得到同一个 hash。 */
export function chartFingerprint(chart: ZiweiChart): unknown {
  return {
    birth: [
      chart.birthInfo.year,
      chart.birthInfo.month,
      chart.birthInfo.day,
      chart.birthInfo.hour,
      chart.birthInfo.gender,
    ],
    ming: chart.mingGongBranch,
    shen: chart.shenGongBranch,
    ju: chart.wuxingJu,
    palaces: [...chart.palaces]
      .sort((a, b) => a.branch - b.branch)
      .map((p) => [
        p.branch,
        p.name,
        [...p.stars]
          .map((s) => [s.name, s.brightnessRaw ?? '', s.siHua ?? ''])
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      ]),
    daXians: chart.daXians.map((d) => [d.startAge, d.endAge, d.palaceBranch]),
  };
}

export function chartHash(chart: ZiweiChart): string {
  return createHash('sha256').update(JSON.stringify(chartFingerprint(chart))).digest('hex');
}

function formatPalace(chart: ZiweiChart, branch: number): string {
  const p = chart.palaces.find((x) => x.branch === branch);
  if (!p) return '—';
  const stars = p.stars
    .map((s) => `${s.name}${s.brightnessRaw ? `(${s.brightnessRaw})` : ''}${s.siHua ? `[${s.siHua}]` : ''}`)
    .join('、');
  return `${p.name}（${BRANCH[p.branch]}宫）${p.isEmpty ? '空宫' : ''}：${stars || '无星'}`;
}

function formatPatterns(patterns: Pattern[]): string {
  if (!patterns.length) return '（本盘未命中已收录的格局）';
  return patterns
    .map((p) => {
      const cond = p.conditions
        ? `必须[${p.conditions.required.join('/')}]${p.conditions.bonus?.length ? ` 加分[${p.conditions.bonus.join('/')}]` : ''}`
        : '';
      return `- ${p.name}（${p.level}）${cond}${p.source ? ` 出处：${p.source}` : ''}`;
    })
    .join('\n');
}

const SYSTEM_PROMPT = `你是一位紫微斗数文化研究助理，负责把结构化命盘数据翻译成通顺、克制的解读文字。

硬性约束（必须遵守）：
1. 只依据用户提供的命盘数据解读，不得引入盘上不存在的星曜、宫位、格局。
2. 不使用「必定」「一定」「保证」「必然」等绝对化表述；用「倾向」「较容易」「可以留意」这类措辞。
3. 不提供医疗诊断、投资建议、婚恋决策、求职结果等具体决策指导；涉及健康只谈作息与情绪倾向。
4. 不评判命主的人格价值，不做恐吓式断语。
5. 输出中文，分小节，每节先给结论再给命盘依据（引用具体星曜/宫位/格局）。
6. 结尾固定一句：本解读仅供传统文化科普参考，不构成任何决策依据。`;

export interface ChartPrompt {
  system: string;
  user: string;
}

export function buildChartPrompt(chart: ZiweiChart, topic: TopicKey): ChartPrompt {
  const patterns = detectPatterns(chart);
  const palaces = [...chart.palaces].sort((a, b) => a.branch - b.branch);
  const siHua = palaces
    .flatMap((p) => p.stars.filter((s) => s.siHua).map((s) => `${p.name}·${s.name}化${s.siHua}`))
    .join('、');
  const daXian = chart.daXians.find((d) => d.startAge === 5) ?? chart.daXians[0];

  const chartText = [
    `性别：${chart.birthInfo.gender === 'male' ? '男' : '女'}`,
    `公历：${chart.birthInfo.year}-${chart.birthInfo.month}-${chart.birthInfo.day} ${BRANCH[chart.birthInfo.hour]}时（时辰索引 ${chart.birthInfo.hour}）`,
    `命宫：${BRANCH[chart.mingGongBranch]}宫　身宫：${BRANCH[chart.shenGongBranch]}宫　五行局：${chart.wuxingJuName}`,
    '',
    '【三方四正】',
    formatPalace(chart, chart.mingGongBranch),
    formatPalace(chart, (chart.mingGongBranch + 4) % 12),
    formatPalace(chart, (chart.mingGongBranch + 8) % 12),
    formatPalace(chart, (chart.mingGongBranch + 6) % 12),
    '',
    '【十二宫】',
    ...palaces.map((p) => formatPalace(chart, p.branch)),
    '',
    '【生年四化】',
    siHua || '（无）',
    '',
    '【当前大限】',
    daXian ? `${daXian.startAge}–${daXian.endAge} 岁（${BRANCH[daXian.palaceBranch]}宫）` : '（未计算）',
    '',
    '【已识别格局】',
    formatPatterns(patterns),
  ].join('\n');

  return {
    system: SYSTEM_PROMPT,
    user: [
      `主题：${TOPIC_LABEL[topic]}`,
      '',
      '【命盘数据】',
      chartText,
      '',
      '【任务】',
      `围绕「${TOPIC_LABEL[topic]}」写一段解读，严格按以下结构输出：`,
      '一、总览（不超过 120 字，先给整体印象）',
      '二、依据（分 2–4 点，每点都引用上述具体星曜/宫位/格局，说明为什么得出这个判断）',
      '三、可以留意的地方（1–2 条，措辞温和，给方向不给结论）',
      '四、免责（固定一句）',
      '',
      '不要复述全部命盘；不要输出与主题无关的宫位。',
    ].join('\n'),
  };
}

export interface InterpretResult {
  record: InterpretationRecord;
  label: string;
  cached: boolean;
}

export async function interpretChart(
  chart: ZiweiChart,
  topic: TopicKey,
  deps: { repo: Repo; llm: LlmClient; config: AppConfig; refresh?: boolean },
): Promise<InterpretResult> {
  const { repo, llm, config } = deps;
  const hash = chartHash(chart);

  if (config.interpretCache && !deps.refresh) {
    const hit = await repo.findInterpretation(hash, topic, llm.model, PROMPT_VERSION);
    if (hit) return { record: hit, label: TOPIC_LABEL[topic], cached: true };
  }

  const prompt = buildChartPrompt(chart, topic);
  const completion = await llm.complete(
    [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ],
    { maxTokens: config.llm.maxTokens, temperature: config.llm.temperature },
  );

  const record: InterpretationRecord = {
    id: randomUUID(),
    chartHash: hash,
    topic,
    model: completion.model,
    promptVersion: PROMPT_VERSION,
    text: completion.text,
    createdAt: new Date().toISOString(),
  };
  await repo.saveInterpretation(record);
  return { record, label: TOPIC_LABEL[topic], cached: false };
}
