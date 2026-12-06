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

export interface StarData {
  name: string;
  type: string;
  brightnessRaw?: string;
  siHua?: string;
}

export interface PalaceData {
  branch: number;
  name: string;
  stars: StarData[];
  isEmpty: boolean;
}

export interface DaXianData {
  startAge: number;
  endAge: number;
  palaceBranch: number;
}

export interface ChartData {
  birthInfo: BirthInfoData;
  mingGongBranch: number;
  shenGongBranch: number;
  wuxingJuName: string;
  palaces: PalaceData[];
  daXians: DaXianData[];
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

export interface ChartResponse {
  chartId: string | null;
  saved: boolean;
  birthInfo: BirthInfoData;
  chart: ChartData;
  meta: ChartMeta;
}

export interface InterpretResponse {
  topic: string;
  label: string;
  text: string;
  cached: boolean;
  model: string;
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
}

/** 地支名（0=子 … 11=亥） */
export const BRANCH_NAMES: string[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 解读主题：key 与后端一致，label 用于展示 */
export const TOPIC_KEYS: string[] = [
  'overview', 'personality', 'love', 'career', 'wealth', 'health', 'family',
  'children', 'move', 'friends', 'home', 'spirit', 'parents'
];

export const TOPIC_LABELS: string[] = [
  '命格总览', '性格特质', '感情婚姻', '事业职业', '财富运势', '健康状况', '兄弟合伙',
  '子女缘分', '迁移外出', '人际贵人', '田宅不动产', '精神福德', '父母长辈'
];
