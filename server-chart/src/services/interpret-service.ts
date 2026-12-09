import { createHash, randomUUID } from 'node:crypto';
import { TOPIC_LABEL, TOPIC_PALACE_NAME, type TopicKey } from '../../lib/ziwei/db-analysis';
import { detectPatterns, type Pattern } from '../../lib/ziwei/patterns';
import type { ZiweiChart } from '../../lib/ziwei/types';
import {
  CHILDHOOD_DAXIAN_INDEX,
  getChildhoodDaXianPalace,
  isChildhoodYear,
  resolveEffectiveDaXianIndex,
} from '../../lib/ziwei/yunxian-context';
import type { AppConfig } from '../config';
import type { InterpretationRecord, Repo } from '../repo/types';
import type { LlmClient, LlmUsage } from './llm';

export const PROMPT_VERSION = 'chart-interpret-v2';
export const TOPICS = Object.keys(TOPIC_LABEL) as TopicKey[];

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 主题关联的核心参考宫位（在命宫三方四正外重点补充）。 */
const TOPIC_EXTRA_PALACES: Partial<Record<TopicKey, string[]>> = {
  love: ['夫妻', '福德'],
  career: ['官禄', '财帛', '迁移'],
  wealth: ['财帛', '田宅', '福德'],
  health: ['疾厄', '福德'],
  move: ['迁移', '仆役'],
  friends: ['仆役', '迁移'],
  home: ['田宅', '财帛'],
  spirit: ['福德', '命宫'],
};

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
    currentAge: chart.currentAge,
    currentDaXianIndex: chart.currentDaXianIndex,
    lunarYear: chart.lunarInfo?.lunarYear,
    lunarMonth: chart.lunarInfo?.lunarMonth,
    lunarDay: chart.lunarInfo?.lunarDay,
    isLeapMonth: chart.lunarInfo?.isLeapMonth,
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

function yearGanZhi(year: number): string {
  const s = ((year - 4) % 10 + 10) % 10;
  const b = ((year - 4) % 12 + 12) % 12;
  return `${STEMS[s]}${BRANCH[b]}年`;
}

function formatPalace(chart: ZiweiChart, branch: number): string {
  const p = chart.palaces.find((x) => x.branch === branch);
  if (!p) return '—';
  const stars = p.stars
    .map((s) => `${s.name}${s.brightnessRaw ? `(${s.brightnessRaw})` : ''}${s.siHua ? `[${s.siHua}]` : ''}`)
    .join('、');
  const borrow = p.isEmpty && p.borrowedStars?.length
    ? `（借对宫「${p.borrowedFromName ?? ''}」主星：${p.borrowedStars.join('、')}）`
    : '';
  const ageText = p.daXianAge ? `〔大限 ${p.daXianAge[0]}–${p.daXianAge[1]}岁〕` : '';
  return `${p.name}（${BRANCH[p.branch]}宫）${ageText}${p.isEmpty ? '空宫' : ''}${borrow}：${stars || '无星'}`;
}

function formatPatterns(patterns: Pattern[]): string {
  if (!patterns.length) return '（本盘未命中已收录的格局）';
  return patterns
    .map((p) => {
      const cond = p.conditions
        ? `必须[${p.conditions.required.join('/')}]${p.conditions.bonus?.length ? ` 加分[${p.conditions.bonus.join('/')}]` : ''}${p.conditions.breaking?.length ? ` 破格[${p.conditions.breaking.join('/')}]` : ''}`
        : '';
      return `- ${p.name}（${p.level}）${cond}${p.source ? ` 出处：${p.source}` : ''}`;
    })
    .join('\n');
}

export interface InterpretOptions {
  targetYear?: number;
  question?: string;
}

export interface InterpretBasis {
  mingPalace: string;
  shenPalace: string;
  wuxingJu: string;
  yinYangGender: string;
  mingZhu: string;
  shenZhu: string;
  lunarDate: string;
  fourPillars: string[];
  daXianText: string;
  targetYear: number | null;
  targetYearGanZhi: string | null;
  siHua: string[];
  patterns: Array<{
    name: string;
    level: Pattern['level'];
    source?: string;
    palaces: string[];
  }>;
}

function resolveYunxianSummary(chart: ZiweiChart, targetYear?: number): {
  daXianText: string;
  targetYearGanZhi: string | null;
  daXianPalaceBranch: number | null;
} {
  const lunarBirthYear = chart.lunarInfo?.lunarYear ?? chart.birthInfo.year;
  const fallbackYear = lunarBirthYear + (chart.currentAge > 0 ? chart.currentAge - 1 : 0);
  const effectiveYear = targetYear ?? fallbackYear;
  const targetGz = targetYear != null ? yearGanZhi(targetYear) : null;
  const nominalAge = effectiveYear - lunarBirthYear + 1;

  if (targetYear != null && isChildhoodYear(chart, targetYear)) {
    const childPalace = getChildhoodDaXianPalace(chart, targetYear);
    return {
      daXianText: `虚岁 ${nominalAge} 岁（童限阶段，大命落${childPalace ? `${childPalace.name}/${BRANCH[childPalace.branch]}宫` : '本命宫'}）`,
      targetYearGanZhi: targetGz,
      daXianPalaceBranch: childPalace?.branch ?? null,
    };
  }

  const dxIndex = targetYear != null
    ? resolveEffectiveDaXianIndex(chart, 'liunian', targetYear)
    : resolveEffectiveDaXianIndex(chart, 'mingpan', effectiveYear);

  if (dxIndex === CHILDHOOD_DAXIAN_INDEX) {
    const childPalace = getChildhoodDaXianPalace(chart, effectiveYear);
    return {
      daXianText: `虚岁 ${nominalAge} 岁（童限阶段，大命落${childPalace ? `${childPalace.name}/${BRANCH[childPalace.branch]}宫` : '本命宫'}）`,
      targetYearGanZhi: targetGz,
      daXianPalaceBranch: childPalace?.branch ?? null,
    };
  }

  const dx = dxIndex >= 0 && dxIndex < chart.daXians.length ? chart.daXians[dxIndex] : undefined;
  if (!dx) {
    return {
      daXianText: `虚岁 ${nominalAge} 岁（大限范围外）`,
      targetYearGanZhi: targetGz,
      daXianPalaceBranch: null,
    };
  }

  const palaceName = dx.palaceName || chart.palaces.find((p) => p.branch === dx.palaceBranch)?.name || '';
  return {
    daXianText: `${dx.startAge}–${dx.endAge} 岁（${palaceName ? `${palaceName} / ` : ''}${BRANCH[dx.palaceBranch]}宫，参考虚岁 ${nominalAge} 岁）`,
    targetYearGanZhi: targetGz,
    daXianPalaceBranch: dx.palaceBranch,
  };
}

const SYSTEM_PROMPT = `你是一位紫微斗数文化研究助理，负责把结构化命盘数据翻译成通顺、克制、有理有据的解读文字。

硬性约束（必须遵守）：
1. 只依据用户提供的命盘数据解读，不得引入盘上不存在的星曜、宫位、格局或大限信息。
2. 不使用「必定」「一定」「保证」「必然」等绝对化表述；用「倾向」「较容易」「可以留意」这类措辞。
3. 不提供医疗诊断、具体投资理财推荐、婚恋去留决策或求职/诉讼结果预测；涉及健康只谈作息与情绪倾向。
4. 不评判命主的人格价值，不做恐吓式断语；若命盘或格局存在不利/破格警示，应以温和提醒和调整方向为主。
5. 输出中文，严格按指定小节输出，每条依据都要明确引用具体宫位、星曜（含亮度或四化）或已识别格局。
6. 若用户提出了具体关注问题，需先聚焦问题给出客观分析再作建议，但仍须严格受上述事实与合规规则约束。
7. 结尾固定一句：本解读仅供传统文化科普参考，不构成任何决策依据。`;

export interface ChartPrompt {
  system: string;
  user: string;
  basis: InterpretBasis;
}

export function buildChartPrompt(chart: ZiweiChart, topic: TopicKey, opts: InterpretOptions = {}): ChartPrompt {
  const patterns = detectPatterns(chart);
  const palaces = [...chart.palaces].sort((a, b) => a.branch - b.branch);
  const siHuaList = palaces.flatMap((p) =>
    p.stars.filter((s) => s.siHua).map((s) => `${p.name}·${s.name}化${s.siHua}`),
  );
  const yunxian = resolveYunxianSummary(chart, opts.targetYear);

  const primaryPalaceName = TOPIC_PALACE_NAME[topic];
  const focusNames = Array.from(new Set([primaryPalaceName, ...(TOPIC_EXTRA_PALACES[topic] ?? [])]));
  const focusPalaceLines = focusNames
    .map((name) => chart.palaces.find((p) => p.name === name))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => formatPalace(chart, p.branch));

  const lunarInfo = chart.lunarInfo;
  const lunarText = lunarInfo
    ? `${lunarInfo.lunarYear}年${lunarInfo.isLeapMonth ? '闰' : ''}${lunarInfo.lunarMonth}月${lunarInfo.lunarDay}日`
    : '（未提供）';
  const fourPillars = lunarInfo?.fourPillars ?? [];

  const daXianDetailLine = yunxian.daXianPalaceBranch != null
    ? `${yunxian.daXianText}\n大限所在宫位详情：${formatPalace(chart, yunxian.daXianPalaceBranch)}`
    : yunxian.daXianText;

  const cleanQuestion = opts.question?.trim() || '';

  const chartText = [
    `性别：${chart.yinYangGender || (chart.birthInfo.gender === 'male' ? '男' : '女')}`,
    `公历：${chart.birthInfo.year}-${chart.birthInfo.month}-${chart.birthInfo.day} ${BRANCH[chart.birthInfo.hour]}时（时辰索引 ${chart.birthInfo.hour}）`,
    `农历：${lunarText}${fourPillars.length ? `　四柱：${fourPillars.join(' ')}` : ''}`,
    `命宫：${BRANCH[chart.mingGongBranch]}宫　身宫：${BRANCH[chart.shenGongBranch]}宫　五行局：${chart.wuxingJuName}`,
    `命主：${chart.mingZhu || '—'}　身主：${chart.shenZhu || '—'}`,
    '',
    '【三方四正（命/财/官/迁）】',
    formatPalace(chart, chart.mingGongBranch),
    formatPalace(chart, (chart.mingGongBranch + 4) % 12),
    formatPalace(chart, (chart.mingGongBranch + 8) % 12),
    formatPalace(chart, (chart.mingGongBranch + 6) % 12),
    '',
    `【本主题重点宫位（${focusNames.join(' / ')}）】`,
    ...(focusPalaceLines.length ? focusPalaceLines : ['—']),
    '',
    '【十二宫全览】',
    ...palaces.map((p) => formatPalace(chart, p.branch)),
    '',
    '【生年四化】',
    siHuaList.join('、') || '（无）',
    '',
    opts.targetYear ? `【目标流年与所属大限（${opts.targetYear} / ${yunxian.targetYearGanZhi}）】` : '【当前大限】',
    daXianDetailLine,
    '',
    '【已识别格局】',
    formatPatterns(patterns),
  ].join('\n');

  const userLines = [
    `主题：${TOPIC_LABEL[topic]}`,
    ...(cleanQuestion ? ['', '【用户重点关注问题】', cleanQuestion] : []),
    '',
    '【命盘数据】',
    chartText,
    '',
    '【任务】',
    cleanQuestion
      ? `围绕主题「${TOPIC_LABEL[topic]}」并结合用户关注问题，严格按以下结构输出分析：`
      : `围绕「${TOPIC_LABEL[topic]}」写一段深度解读，严格按以下结构输出：`,
    '一、核心结论（120 字以内，概括该维度或问题的整体倾向）',
    '二、盘面依据（分 2–4 点，逐点引用上方具体的宫位、星曜亮度、四化、大限或已识别格局，说明判断逻辑）',
    '三、运限与行动建议（2–3 条，结合上述大限/流年与星性特点，措辞温和务实，只给方向不做绝对化断语）',
    '四、免责声明（固定一句）',
    '',
    '注意：不要复述整张十二宫；严禁提及命盘中不存在的星曜或典籍名称。',
  ];

  const basis: InterpretBasis = {
    mingPalace: `${BRANCH[chart.mingGongBranch]}宫`,
    shenPalace: `${BRANCH[chart.shenGongBranch]}宫`,
    wuxingJu: chart.wuxingJuName,
    yinYangGender: chart.yinYangGender || (chart.birthInfo.gender === 'male' ? '男' : '女'),
    mingZhu: chart.mingZhu || '',
    shenZhu: chart.shenZhu || '',
    lunarDate: lunarText,
    fourPillars,
    daXianText: yunxian.daXianText,
    targetYear: opts.targetYear ?? null,
    targetYearGanZhi: yunxian.targetYearGanZhi,
    siHua: siHuaList,
    patterns: patterns.map((p) => ({
      name: p.name,
      level: p.level,
      source: p.source,
      palaces: p.palaces,
    })),
  };

  return {
    system: SYSTEM_PROMPT,
    user: userLines.join('\n'),
    basis,
  };
}

function buildCacheTopicKey(topic: TopicKey, opts: InterpretOptions): string {
  const q = opts.question?.trim() ?? '';
  if (opts.targetYear == null && !q) return topic;
  const qHash = q ? createHash('sha256').update(q).digest('hex').slice(0, 12) : '';
  return `${topic}|y=${opts.targetYear ?? ''}|q=${qHash}`;
}

export interface InterpretResult {
  record: InterpretationRecord;
  label: string;
  cached: boolean;
  basis: InterpretBasis;
  usage?: LlmUsage;
}

const inflightRequests = new Map<string, Promise<InterpretResult>>();

async function doInterpretChart(
  chart: ZiweiChart,
  topic: TopicKey,
  deps: {
    repo: Repo;
    llm: LlmClient;
    config: AppConfig;
    refresh?: boolean;
    targetYear?: number;
    question?: string;
  },
): Promise<InterpretResult> {
  const { repo, llm, config, targetYear, question } = deps;
  const hash = chartHash(chart);
  const opts: InterpretOptions = { targetYear, question };
  const cacheTopicKey = buildCacheTopicKey(topic, opts);
  const prompt = buildChartPrompt(chart, topic, opts);

  if (config.interpretCache && !deps.refresh) {
    const hit = await repo.findInterpretation(hash, cacheTopicKey, llm.model, PROMPT_VERSION);
    if (hit) {
      return { record: hit, label: TOPIC_LABEL[topic], cached: true, basis: prompt.basis };
    }
  }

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
    topic: cacheTopicKey,
    model: completion.model,
    promptVersion: PROMPT_VERSION,
    text: completion.text,
    createdAt: new Date().toISOString(),
  };
  await repo.saveInterpretation(record);
  return {
    record,
    label: TOPIC_LABEL[topic],
    cached: false,
    basis: prompt.basis,
    usage: completion.usage,
  };
}

export async function interpretChart(
  chart: ZiweiChart,
  topic: TopicKey,
  deps: {
    repo: Repo;
    llm: LlmClient;
    config: AppConfig;
    refresh?: boolean;
    targetYear?: number;
    question?: string;
  },
): Promise<InterpretResult> {
  const hash = chartHash(chart);
  const cacheTopicKey = buildCacheTopicKey(topic, { targetYear: deps.targetYear, question: deps.question });
  const key = `${hash}:${cacheTopicKey}:${deps.llm.model}:${PROMPT_VERSION}`;
  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const promise = doInterpretChart(chart, topic, deps);
  inflightRequests.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightRequests.delete(key);
  }
}
