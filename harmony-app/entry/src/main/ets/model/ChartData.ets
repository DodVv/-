/**
 * 与 server-chart 接口一一对应的数据模型。
 * 字段命名保持和 JSON 一致，方便 JSON.parse 后直接映射。
 */

export interface BirthInfoData {
  year: number;
  month: number;
  day: number;
  hour: number;
  gender: string;
}

export interface LunarInfoData {
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth: boolean;
  fourPillars?: string[];
}

export interface StarData {
  name: string;
  type: string;
  brightnessRaw?: string;
  siHua?: string;
}

export interface PalaceData {
  branch: number;
  stem?: number;
  name: string;
  stars: StarData[];
  daXianAge?: number[];
  isCurrentDaXian?: boolean;
  isShenGong?: boolean;
  isEmpty: boolean;
  borrowedFromName?: string;
  borrowedStars?: string[];
}

export interface DaXianData {
  startAge: number;
  endAge: number;
  palaceBranch: number;
  palaceName?: string;
}

export interface ChartData {
  birthInfo: BirthInfoData;
  lunarInfo?: LunarInfoData;
  mingGongBranch: number;
  shenGongBranch: number;
  wuxingJuName: string;
  palaces: PalaceData[];
  daXians: DaXianData[];
  currentAge?: number;
  currentDaXianIndex?: number;
  mingZhu?: string;
  shenZhu?: string;
  yinYangGender?: string;
}

export interface ChartMeta {
  trueSolarUsed: boolean;
  longitude: number;
  longitudeCorrectionMinutes: number;
  equationOfTimeMinutes: number;
  branch: number;
  dayOffset: number;
  unknownTime: boolean;
  warnings: string[];
}

export interface PatternConditionData {
  required: string[];
  bonus?: string[];
  breaking?: string[];
}

export interface PatternData {
  name: string;
  level: string;
  description: string;
  palaces: string[];
  conditions?: PatternConditionData;
  source?: string;
}

export interface MingSummaryData {
  stars: string[];
  keywords: string[];
  nature: string;
}

export interface SiHuaItemData {
  palaceName: string;
  palaceBranch: number;
  starName: string;
  siHua: string;
}

export interface ChartAnalysis {
  mingSummary: MingSummaryData;
  patterns: PatternData[];
  siHua: SiHuaItemData[];
  currentAge: number;
  currentDaXian: DaXianData | null;
}

export interface ChartResponse {
  chartId: string | null;
  saved: boolean;
  birthInfo: BirthInfoData;
  chart: ChartData;
  meta: ChartMeta;
  analysis?: ChartAnalysis;
}

export interface ChartListBirthSummary {
  year: number;
  month: number;
  day: number;
  clockHour: number | null;
  clockMinute: number | null;
  unknownTime: boolean;
  gender: string;
  city: string | null;
}

export interface ChartSummaryItem {
  id: string;
  name: string | null;
  createdAt: string;
  birth: ChartListBirthSummary;
  mingGongBranch: number;
  wuxingJuName: string;
}

export interface ChartListResponse {
  items: ChartSummaryItem[];
  limit: number;
  offset: number;
}

export interface ChartDetailResponse {
  id: string;
  name: string | null;
  createdAt: string;
  chart: ChartData;
  analysis?: ChartAnalysis;
}

export interface BasisPatternRef {
  name: string;
  level: string;
  source?: string;
  palaces: string[];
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
  patterns: BasisPatternRef[];
}

export interface LlmUsageData {
  promptTokens?: number;
  completionTokens?: number;
}

export interface InterpretResponse {
  topic: string;
  label: string;
  targetYear: number | null;
  question: string | null;
  text: string;
  basis?: InterpretBasis;
  cached: boolean;
  model: string;
  usage: LlmUsageData | null;
}

export interface HealthzResponse {
  ok: boolean;
  repo: string;
  llm: string;
  llmReady?: boolean;
  model: string;
  promptVersion: string;
  topics: number;
}

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

/** 排盘请求（POST /api/chart 的 body） */
export interface ChartRequest {
  name?: string;
  gender: string;
  year: number;
  month: number;
  day: number;
  clockHour?: number;
  clockMinute?: number;
  unknownTime?: boolean;
  longitude?: number;
  city?: string;
}

/** 解读请求（POST /api/chart/interpret 的 body） */
export interface InterpretRequest {
  chart: ChartData;
  topic: string;
  targetYear?: number;
  question?: string;
  refresh?: boolean;
}

/** 地支名（0=子 … 11=亥） */
export const BRANCH_NAMES: string[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 天干名（0=甲 … 9=癸） */
export const STEM_NAMES: string[] = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

/** 解读主题：key 与后端一致，label 用于展示 */
export const TOPIC_KEYS: string[] = [
  'overview', 'personality', 'love', 'career', 'wealth', 'health', 'family',
  'children', 'move', 'friends', 'home', 'spirit', 'parents'
];

export const TOPIC_LABELS: string[] = [
  '命格总览', '性格特质', '感情婚姻', '事业职业', '财富运势', '健康状况', '兄弟合伙',
  '子女缘分', '迁移外出', '人际贵人', '田宅不动产', '精神福德', '父母长辈'
];
