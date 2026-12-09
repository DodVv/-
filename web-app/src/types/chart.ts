export type Gender = 'male' | 'female';
export type LunarMonthPolicy = 'split' | 'next-month' | 'prev-month' | 'origin-month';

export type TopicKey =
  | 'overview'
  | 'personality'
  | 'love'
  | 'career'
  | 'wealth'
  | 'health'
  | 'family'
  | 'children'
  | 'move'
  | 'friends'
  | 'home'
  | 'spirit'
  | 'parents';

export const TOPICS: TopicKey[] = [
  'overview',
  'personality',
  'love',
  'career',
  'wealth',
  'health',
  'family',
  'children',
  'move',
  'friends',
  'home',
  'spirit',
  'parents',
];

export const TOPIC_LABELS: Record<TopicKey, string> = {
  overview: '命格总览',
  personality: '性格特质',
  love: '感情婚姻',
  career: '事业职业',
  wealth: '财富运势',
  health: '健康状况',
  family: '兄弟合伙',
  children: '子女缘分',
  move: '迁移外出',
  friends: '人际贵人',
  home: '田宅不动产',
  spirit: '精神福德',
  parents: '父母长辈',
};

export interface BirthInputPayload {
  name?: string;
  gender: Gender;
  year: number;
  month: number;
  day: number;
  clockHour?: number;
  clockMinute?: number;
  unknownTime?: boolean;
  longitude?: number;
  city?: string;
  province?: string;
  leapMonth?: LunarMonthPolicy;
  save?: boolean;
}

export interface BirthInfo {
  year: number;
  month: number;
  day: number;
  hour: number;
  gender: Gender;
  name?: string;
  province?: string;
  city?: string;
  longitude?: number;
  origInput?: {
    year: number;
    month: number;
    day: number;
    clockHour: number;
    clockMinute: number;
  };
}

export interface LunarInfo {
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  yearStem: number;
  yearBranch: number;
  isLeapMonth: boolean;
  fourPillars?: [string, string, string, string];
  fourPillarsLunar?: [string, string, string, string];
}

export type SiHua = '禄' | '权' | '科' | '忌';
export type StarBrightness = '庙' | '旺' | '得' | '利' | '平' | '不' | '闲' | '陷' | '地';

export interface Star {
  name: string;
  type: 'major' | 'minor' | 'lucky' | 'sha';
  siHua?: SiHua;
  brightness?: 'bright' | 'normal' | 'dim';
  brightnessRaw?: StarBrightness;
}

export interface SelfSihuaMark {
  siHua: SiHua;
  starName: string;
}

export interface Palace {
  branch: number;
  stem: number;
  name: string;
  stars: Star[];
  daXianAge?: [number, number];
  isCurrentDaXian?: boolean;
  isMingGong?: boolean;
  isShenGong?: boolean;
  selfSihua?: SelfSihuaMark[];
  oppositeBranch?: number;
  isEmpty?: boolean;
  borrowedFromBranch?: number;
  borrowedFromName?: string;
  borrowedStars?: string[];
}

export interface DaXianSiHua {
  stemIndex: number;
  stemName: string;
  lu: string;
  quan: string;
  ke: string;
  ji: string;
}

export interface DaXian {
  startAge: number;
  endAge: number;
  palaceBranch: number;
  palaceName: string;
  stemIndex?: number;
  stemName?: string;
  siHua?: DaXianSiHua;
}

export interface ZiweiChart {
  birthInfo: BirthInfo;
  lunarInfo: LunarInfo;
  mingGongBranch: number;
  shenGongBranch: number;
  wuxingJu: number;
  wuxingJuName: string;
  ziweiPos: number;
  palaces: Palace[];
  daXians: DaXian[];
  currentAge: number;
  currentDaXianIndex: number;
  mingZhu?: string;
  shenZhu?: string;
  yinYangGender?: string;
}

export interface ChartMeta {
  trueSolarUsed: boolean;
  longitude: number;
  longitudeCorrectionMinutes: number;
  equationOfTimeMinutes: number;
  totalCorrectionMinutes: number;
  branch: number;
  dayOffset: number;
  unknownTime: boolean;
  leapMonth: LunarMonthPolicy;
  warnings: string[];
}

export interface PatternCondition {
  required: string[];
  bonus?: string[];
  breaking?: string[];
}

export interface Pattern {
  name: string;
  level: 'excellent' | 'good' | 'neutral' | 'caution';
  description: string;
  palaces: string[];
  conditions?: PatternCondition;
  source?: string;
}

export interface ChartAnalysisSiHua {
  palaceName: string;
  palaceBranch: number;
  starName: string;
  siHua: string;
}

export interface ChartAnalysis {
  mingSummary: {
    stars: string[];
    keywords: string[];
    nature: string;
  };
  patterns: Pattern[];
  siHua: ChartAnalysisSiHua[];
  currentAge: number;
  currentDaXian: DaXian | null;
}

export interface ChartResponse {
  chartId: string | null;
  saved: boolean;
  birthInfo: BirthInfo;
  chart: ZiweiChart;
  meta: ChartMeta;
  analysis: ChartAnalysis;
}

export interface ChartSummary {
  id: string;
  name: string | null;
  createdAt: string;
  birth: {
    year: number;
    month: number;
    day: number;
    clockHour: number | null;
    clockMinute: number | null;
    unknownTime: boolean;
    gender: Gender;
    city: string | null;
  };
  mingGongBranch: number;
  wuxingJuName: string;
}

export interface ChartListResponse {
  items: ChartSummary[];
  limit: number;
  offset: number;
  nextOffset: number | null;
}

export interface ChartDetailResponse {
  id: string;
  name: string | null;
  createdAt: string;
  birthInput: Record<string, unknown>;
  chart: ZiweiChart;
  analysis: ChartAnalysis;
}

export interface InterpretRequest {
  chartId?: string;
  chart?: ZiweiChart;
  topic: TopicKey;
  targetYear?: number;
  question?: string;
  refresh?: boolean;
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

export interface InterpretResponse {
  chartHash: string;
  topic: TopicKey;
  label: string;
  targetYear: number | null;
  question: string | null;
  text: string;
  basis: InterpretBasis;
  cached: boolean;
  model: string;
  promptVersion: string;
  usage: {
    promptTokens?: number;
    completionTokens?: number;
  } | null;
  createdAt: string;
}

export interface PromptPreviewResponse {
  topic: TopicKey;
  label: string;
  system: string;
  user: string;
}

export interface HealthStatus {
  ok: boolean;
  repo: string;
  llm: string;
  llmReady: boolean;
  model: string;
  promptVersion: string;
  topics: number;
  time: string;
}

export type GuideMode = 'rule-only' | 'llm' | 'llm-degraded';
export type Horizon = 'today' | 'week' | 'month';
export type Mood = 'calm' | 'anxious' | 'low' | 'eager' | 'unknown';
export type ReviewResult = 'done' | 'partial' | 'not-done';

export interface GuideRequest {
  divinationHypothesis?: {
    branch: 'chart' | 'divine';
    topic?: TopicKey;
    statement: string;
    confidence?: 'low' | 'medium' | 'high';
    source?: {
      endpoint?: string;
      chartHash?: string;
      promptVersion?: string;
      model?: string;
    };
    structuredHint?: {
      mingGongBranch?: number;
      wuxingJuName?: string;
      mainStars?: string[];
      patterns?: string[];
      hexagram?: string;
    };
  };
  userQuestion?: string;
  context: {
    userId: string;
    locale?: 'zh-CN';
    mood?: Mood;
    chartId?: string;
    historySummary?: Array<{ guideId: string; mainAction: string; reviewResult: ReviewResult; observation?: string }>;
  };
  options?: {
    mode?: 'auto' | 'rule-only' | 'llm';
    horizon?: Horizon;
    refresh?: boolean;
  };
}

export interface GuideResponse {
  guideId: string | null;
  createdAt: string;
  analysis: {
    restatement: string;
    evidenceLedger: {
      verifiedFacts: Array<{ text: string; source: 'user-stated' | 'system-derived' }>;
      inferences: Array<{ text: string; reasoning: string }>;
      unknowns: Array<{ text: string; whyItMatters: string }>;
    };
    contradiction: {
      pairs: Array<{ a: string; b: string; isPrincipal?: boolean }>;
      principal: { statement: string; why: string; dominantSide?: string };
      nature: 'antagonistic' | 'non-antagonistic';
    };
    confidence: 'low' | 'medium' | 'high';
  };
  actionPlan: {
    mainAction: {
      what: string;
      why: string;
      when: string;
      successCriteria: string;
      effort: 'low' | 'medium' | 'high';
    };
    deferred: Array<{ item: string; reason: string }>;
    stopCondition: string;
    actionDueAt?: string;
    nextReviewAt?: string;
  };
  tradeoffs?: Array<{
    a: string;
    b: string;
    currentEmphasis: 'a' | 'b' | 'balanced';
    floor?: string;
  }>;
  /**
   * 方法论说明：全模块唯一允许出现经典原文的字段，后端最多返回 2 条。
   * text 必须与 explain 成对展示，禁止单独渲染原文。
   */
  methodologyNotes?: Array<{
    citationId: string;
    text: string;
    work: string;
    year: string;
    url: string;
    explain: string;
    context: string;
  }>;
  safety: {
    disclaimer: string;
    blockedTopics: string[];
    absoluteWordingFree: boolean;
  };
  meta: {
    mode: GuideMode;
    promptVersion: string;
    model: string;
    cacheHit: boolean;
    elapsedMs: number;
  };
}

export interface GuideListItem {
  id: string;
  createdAt: string;
  mainAction?: string;
  actionDueAt?: string;
  reviewResult?: ReviewResult;
  topic?: string;
  chartId?: string;
  chartHash?: string;
  model: string;
  mode?: GuideMode;
}
