export type WuXing = '木' | '火' | '土' | '金' | '水';
export type LiuQin = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';
export type LiuShen = '青龙' | '朱雀' | '勾陈' | '腾蛇' | '白虎' | '玄武';
export type TrigramKey = 'qian' | 'dui' | 'li' | 'zhen' | 'xun' | 'kan' | 'gen' | 'kun';

/** 铜钱起卦单爻数值：6=老阴(动), 7=少阳(静), 8=少阴(静), 9=老阳(动) */
export type YaoThrowValue = 6 | 7 | 8 | 9;
export type CastMethod = 'time' | 'coin';

export type HexagramRank =
  | '本宫'
  | '一世'
  | '二世'
  | '三世'
  | '四世'
  | '五世'
  | '游魂'
  | '归魂';

export interface HexagramInfo {
  /** 6 位二进制码，自初爻至上爻（'1'=阳, '0'=阴） */
  code: string;
  name: string;
  palace: TrigramKey;
  palaceName: string;
  palaceElement: WuXing;
  rank: HexagramRank;
  /** 世爻位置（1..6，1=初爻，6=上爻） */
  shiPosition: number;
  /** 应爻位置（1..6） */
  yingPosition: number;
  upperTrigram: TrigramKey;
  lowerTrigram: TrigramKey;
}

export interface FuShenInfo {
  liuQin: LiuQin;
  stem: string;
  branch: string;
  element: WuXing;
  /** 借自本宫纯卦的名称 */
  fromHexagram: string;
}

export interface YaoLine {
  /** 爻位 1..6（1=初爻, 6=上爻） */
  position: number;
  /** 爻名（初九/六二/...） */
  label: string;
  /** 阴阳：1=阳, 0=阴 */
  yinYang: 0 | 1;
  /** 起卦原始值 6/7/8/9 */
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
  /** 伏神（仅当本卦缺该六亲且借自本宫同爻位时出现） */
  fuShen?: FuShenInfo;
  /** 变爻信息（仅动爻存在） */
  changed?: {
    yinYang: 0 | 1;
    stem: string;
    branch: string;
    ganZhi: string;
    element: WuXing;
    liuQin: LiuQin;
    relationToOriginal: '化进神' | '化退神' | '回头生' | '回头克' | '比和' | '化泄' | '化耗' | '伏吟';
  };
  /** 当月当日起卦状态标记 */
  statuses: string[];
}

export interface LunarDateContext {
  /** 原始输入的 ISO 时间或规范化时间 */
  isoDatetime: string;
  solarText: string;
  lunarText: string;
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  isLeapMonth: boolean;
  yearBranchIndex: number; // 0..11
  hourBranchIndex: number; // 0..11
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
}

export interface LiuyaoRuleAnalysis {
  missingLiuQin: LiuQin[];
  movingPositions: number[];
  isSixHe: boolean;
  isSixChong: boolean;
  isFuYin: boolean;
  isFanYin: boolean;
  /** 结构化要点（硬约束输入给大模型解读） */
  highlights: string[];
  /** 依据问事类别给出的参考用神方向 */
  recommendedYongShen: LiuQin[];
  /** 规则初步态势标签 */
  trendTag: '偏吉' | '平稳' | '需谨慎' | '变动较大';
}

export interface LiuyaoInput {
  datetime: string;
  question: string;
  method: CastMethod;
  /** method='coin' 时提供 6 个数值（自初爻到上爻）；若缺省也可随机或校验 */
  throws?: YaoThrowValue[];
}

export interface LiuyaoChart {
  question: string;
  method: CastMethod;
  calendar: LunarDateContext;
  throws: YaoThrowValue[];
  benGua: HexagramInfo;
  bianGua: HexagramInfo | null;
  /** 自初爻至上爻（index 0..5，即 position 1..6） */
  lines: YaoLine[];
  analysis: LiuyaoRuleAnalysis;
}
