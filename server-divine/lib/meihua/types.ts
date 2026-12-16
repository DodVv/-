import type { LunarDateContext, TrigramKey, WuXing } from '../liuyao/types';

export type MeihuaMethod = 'time' | 'number' | 'text';

export type TiYongRelation = '用生体' | '体用比和' | '体克用' | '体生用' | '用克体';

export type QiState = '旺' | '相' | '休' | '囚' | '死';

export interface MeihuaTrigramView {
  key: TrigramKey;
  name: string;
  symbol: string;
  number: number; // 先天八卦数 1..8
  element: WuXing;
  nature: string;
  direction: string;
  colors: string;
  traits: string;
  people: string;
  body: string;
  objects: string;
  bits: [0 | 1, 0 | 1, 0 | 1];
}

export interface MeihuaHexagramView {
  code: string; // 自初爻至上爻 6 位 0/1
  name: string;
  palaceName: string;
  palaceElement: WuXing;
  upper: MeihuaTrigramView;
  lower: MeihuaTrigramView;
  lines: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
}

export interface MeihuaRelationStage {
  stage: '本卦（现状）' | '下互（内因）' | '上互（过程）' | '变卦（结局）';
  targetTrigramName: string;
  targetElement: WuXing;
  relation: TiYongRelation;
  verdict: '大吉' | '次吉' | '小吉' | '小凶' | '凶';
  summary: string;
}

export interface MeihuaCastInput {
  datetime: string;
  question: string;
  method: MeihuaMethod;
  /** 数字起卦：2 个或 3 个正整数，或者传 rawNumberText 由服务端拆分 */
  numbers?: number[];
  /** 数字起卦：连续数字串（如车牌、页码、心念串），当未提供 numbers 时使用 */
  rawNumberText?: string;
  /** 数字起卦（两数法）是否加当前时辰数取动爻，默认 false */
  includeHour?: boolean;
  /** 汉字起卦：1~16 个汉字 */
  text?: string;
  /** 选填外应（声音/颜色/方位/所见物象） */
  waiYing?: string;
}

export interface MeihuaCalculationMeta {
  method: MeihuaMethod;
  formulaSummary: string;
  upperRaw: number;
  lowerRaw: number;
  movingRaw: number;
  upperNum: number; // 1..8
  lowerNum: number; // 1..8
  movingLine: number; // 1..6（自下而上）
  textBreakdown?: Array<{ char: string; strokes: number; exact: boolean }>;
  numbersUsed?: number[];
}

export interface MeihuaChart {
  question: string;
  method: MeihuaMethod;
  waiYing?: string;
  calendar: LunarDateContext;
  calculation: MeihuaCalculationMeta;
  movingLine: number; // 1..6
  tiPosition: 'upper' | 'lower';
  yongPosition: 'upper' | 'lower';
  tiTrigram: MeihuaTrigramView;
  yongTrigram: MeihuaTrigramView;
  benGua: MeihuaHexagramView;
  huGua: MeihuaHexagramView;
  /** 乾坤无互，依古法互其变卦 */
  huFromBian: boolean;
  bianGua: MeihuaHexagramView;
  cuoGua: MeihuaHexagramView;
  zongGua: MeihuaHexagramView;
  analysis: {
    tiQiState: QiState;
    tiQiSummary: string;
    stages: MeihuaRelationStage[];
    overallTrend: string;
    timingHint: string;
    highlights: string[];
  };
}
