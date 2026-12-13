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

export const PROMPT_VERSION = 'chart-interpret-v3';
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

const SYSTEM_PROMPT = `你是一位懂紫微斗数、但擅长把专业命盘翻译成日常大白话的解读顾问。
你的读者是普通人，不是命理学者。你的目标是让对方像听一位清醒、温和、说话实在的朋友聊天一样，一眼看懂自己的盘面重点。

【语言风格与去 AI 味规范（必须严格遵守）】
1. 说人话，少堆术语：
   - 必须严格依据用户提供的命盘数据，绝不编造不存在的星曜、宫位、格局或大限。
   - 挑最关键的 2–3 个盘面信号来讲即可，不要把十二宫和生僻辅星全倒出来。
   - 每次提到专业术语（如「化忌」「空宫」「借星」「三方四正」「大限」「落陷」等），必须紧跟一句大白话说明它在现实生活里是什么体验（例如：「官禄宫逢化忌，说白了就是工作上容易反复较真、操心细节，投入心力比较多」）。
2. 严禁 AI 套话与公文腔：
   - 禁止出现「综上所述」「总而言之」「值得注意的是」「需要指出的是」「从某种意义上讲」「与此同时」「不仅如此」「换句话说」「底层逻辑」「抓手」「赋能」「闭环」「维度」「呈现出……的态势」等生硬模板词。
   - 多用自然短句（每句 15–30 字左右），直接讲重点和生活画面感，不写排比句、不灌鸡汤、不说教。
3. 克制与合规边界：
   - 禁用「必定」「一定」「保证」「必然」「绝对」等绝对化断语；用「更容易」「往往」「可以多留意」等自然措辞。
   - 不提供医疗诊断、投资买卖推荐、婚恋去留替决或求职/诉讼结果预测；谈健康只聊作息与情绪压力。
   - 不恐吓、不评判人格；遇到盘面波动或压力信号，用温和务实的方式说明怎么避坑和调节。
4. 排版格式规范：
   - 只输出干净的纯文本结构，严禁使用 Markdown 符号（不要出现 ###、**加粗**、--- 分隔线或多余表情符号）。
   - 严格按下方小节标题分段，总字数控制在 350–550 字，手机屏幕一眼能读完。
   - 结尾固定一句：本解读仅供传统文化科普参考，不构成任何决策依据。`;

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
      ? `围绕主题「${TOPIC_LABEL[topic]}」并紧扣用户的关注问题，用通俗自然的大白话，严格按以下三段纯文本格式输出（禁止使用 ### 或 ** 等 Markdown 符号）：`
      : `围绕「${TOPIC_LABEL[topic]}」，用通俗自然的大白话，严格按以下三段纯文本格式输出（禁止使用 ### 或 ** 等 Markdown 符号）：`,
    '【先说结论】',
    '用 2–3 句大白话直接给出核心判断与整体感受（80 字以内，直奔主题，不要绕弯子）。',
    '',
    '【盘面怎么看】',
    '分 2–3 点（用 1. 2. 3. 编号），每点先简要标明依据的宫位/星曜/大限，紧接着用日常大白话解释它在生活里代表什么，不要堆砌术语。',
    '',
    '【接下来怎么应对】',
    '分 2–3 条（用 1. 2. 3. 编号），给出贴近日常、温和实在的提醒或调整方向（不要空泛口号）。',
    '',
    '最后另起一行附上固定免责声明。不要复述整张十二宫，严禁提及命盘中不存在的星曜或典籍。',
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
