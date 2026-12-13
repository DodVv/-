export type WuXing = '木' | '火' | '土' | '金' | '水';
export type LiuQin = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';
export type LiuShen = '青龙' | '朱雀' | '勾陈' | '腾蛇' | '白虎' | '玄武';
export type CastMethod = 'time' | 'coin';
export type YaoThrowValue = 6 | 7 | 8 | 9;

export interface HexagramInfo {
  code: string;
  name: string;
  palace: string;
  palaceName: string;
  palaceElement: WuXing;
  rank: string;
  shiPosition: number;
  yingPosition: number;
}

export interface YaoLine {
  position: number;
  label: string;
  yinYang: 0 | 1;
  rawValue: YaoThrowValue;
  isMoving: boolean;
  isShi: boolean;
  isYing: boolean;
  stem: string;
  branch: string;
  ganZhi: string;
  element: WuXing;
  liuQin: LiuQin;
  liuShen: LiuShen;
  fuShen?: {
    liuQin: LiuQin;
    stem: string;
    branch: string;
    element: WuXing;
    fromHexagram: string;
  };
  changed?: {
    yinYang: 0 | 1;
    stem: string;
    branch: string;
    ganZhi: string;
    element: WuXing;
    liuQin: LiuQin;
    relationToOriginal: string;
  };
  statuses: string[];
}

export interface LiuyaoChart {
  question: string;
  method: CastMethod;
  calendar: {
    isoDatetime: string;
    solarText: string;
    lunarText: string;
    fourPillars: {
      year: string;
      month: string;
      day: string;
      hour: string;
    };
    monthBranch: string;
    monthElement: WuXing;
    dayStem: string;
    dayBranch: string;
    dayElement: WuXing;
    xunKong: [string, string];
  };
  throws: YaoThrowValue[];
  benGua: HexagramInfo;
  bianGua: HexagramInfo | null;
  lines: YaoLine[];
  analysis: {
    missingLiuQin: LiuQin[];
    movingPositions: number[];
    isSixHe: boolean;
    isSixChong: boolean;
    isFuYin: boolean;
    isFanYin: boolean;
    highlights: string[];
    recommendedYongShen: LiuQin[];
    trendTag: '偏吉' | '平稳' | '需谨慎' | '变动较大';
  };
}

export interface DivineCastResponse {
  divineId: string | null;
  saved: boolean;
  chart: LiuyaoChart;
}

export interface DivineTossResponse {
  throws: YaoThrowValue[];
  details: Array<{
    position: number;
    value: YaoThrowValue;
    label: string;
    isMoving: boolean;
  }>;
}

export interface DivineInterpretResponse {
  divineHash: string;
  text: string;
  basis: {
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
  };
  guideSeed: {
    branch: 'divine';
    statement: string;
    structuredHint: {
      hexagram: string;
      benGuaName?: string;
      bianGuaName?: string | null;
      shiPosition?: number;
      yingPosition?: number;
      movingPositions?: number[];
    };
    source?: {
      endpoint: '/api/divine/interpret';
      divineHash: string;
      promptVersion: string;
      model: string;
      mode: 'llm' | 'rule-only';
    };
  };
  fallbackReason?: 'upstream-error' | 'invalid-json' | 'invalid-schema' | 'chart-mismatch' | 'invalid-commentary';
  cached: boolean;
  model: string;
  promptVersion: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
  };
  createdAt: string;
}

export interface DivinePromptPreview {
  system: string;
  user: string;
}

export interface DivineSummary {
  id: string;
  question: string;
  method: CastMethod;
  createdAt: string;
  benGuaName: string;
  bianGuaName: string | null;
  trendTag: string;
}

export interface DivineDetailRecord {
  id: string;
  question: string;
  method: CastMethod;
  chart: LiuyaoChart;
  createdAt: string;
}
