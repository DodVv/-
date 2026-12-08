import type { Gender, LunarMonthPolicy } from '../types/chart';

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
export const SHICHEN_LABELS = [
  '早子 (00:00–00:59)',
  '丑时 (01:00–02:59)',
  '寅时 (03:00–04:59)',
  '卯时 (05:00–06:59)',
  '辰时 (07:00–08:59)',
  '巳时 (09:00–10:59)',
  '午时 (11:00–12:59)',
  '未时 (13:00–14:59)',
  '申时 (15:00–16:59)',
  '酉时 (17:00–18:59)',
  '戌时 (19:00–20:59)',
  '亥时 (21:00–22:59)',
] as const;

export interface CityPreset {
  name: string;
  longitude: number;
}

export const CITY_PRESETS: CityPreset[] = [
  { name: '北京', longitude: 116.4 },
  { name: '上海', longitude: 121.5 },
  { name: '广州', longitude: 113.26 },
  { name: '深圳', longitude: 114.06 },
  { name: '杭州', longitude: 120.15 },
  { name: '南京', longitude: 118.78 },
  { name: '成都', longitude: 104.06 },
  { name: '重庆', longitude: 106.55 },
  { name: '武汉', longitude: 114.3 },
  { name: '西安', longitude: 108.94 },
  { name: '天津', longitude: 117.2 },
  { name: '郑州', longitude: 113.65 },
];

export interface BirthFormValues {
  name: string;
  gender: Gender;
  year: string;
  month: string;
  day: string;
  clockHour: string;
  clockMinute: string;
  unknownTime: boolean;
  city: string;
  longitude: string;
  leapMonth: LunarMonthPolicy;
}

export interface BirthDemoPreset {
  label: string;
  description: string;
  values: BirthFormValues;
}

export const BIRTH_DEMO_PRESETS: BirthDemoPreset[] = [
  {
    label: '基准示例 · 1990男',
    description: '1990-06-15 14:30 北京（真太阳时校正为未时）',
    values: {
      name: '示例命盘',
      gender: 'male',
      year: '1990',
      month: '6',
      day: '15',
      clockHour: '14',
      clockMinute: '30',
      unknownTime: false,
      city: '北京',
      longitude: '116.4',
      leapMonth: 'split',
    },
  },
  {
    label: '晚子时跨日 · 1995女',
    description: '1995-05-09 23:40 上海（演示晚子时换日）',
    values: {
      name: '晚子时示例',
      gender: 'female',
      year: '1995',
      month: '5',
      day: '9',
      clockHour: '23',
      clockMinute: '40',
      unknownTime: false,
      city: '上海',
      longitude: '121.5',
      leapMonth: 'split',
    },
  },
  {
    label: '时辰不详 · 2001男',
    description: '2001-09-20 时辰不详（演示缺省提示）',
    values: {
      name: '时辰不详示例',
      gender: 'male',
      year: '2001',
      month: '9',
      day: '20',
      clockHour: '0',
      clockMinute: '0',
      unknownTime: true,
      city: '杭州',
      longitude: '120.15',
      leapMonth: 'split',
    },
  },
];

export function getDaysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 31;
  }
  return new Date(year, month, 0).getDate();
}

/**
 * 紫微斗数传统四边方盘（4×4 网格）中各宫地支对应的 CSS Grid 坐标（row 1–4, col 1–4）。
 * 顺时针：寅(左下)→卯→辰→巳(左上)→午→未→申(右上)→酉→戌→亥(右下)→子→丑。
 */
export const TRADITIONAL_GRID_POS: Record<number, { row: number; col: number }> = {
  5: { row: 1, col: 1 }, // 巳
  6: { row: 1, col: 2 }, // 午
  7: { row: 1, col: 3 }, // 未
  8: { row: 1, col: 4 }, // 申
  4: { row: 2, col: 1 }, // 辰
  9: { row: 2, col: 4 }, // 酉
  3: { row: 3, col: 1 }, // 卯
  10: { row: 3, col: 4 }, // 戌
  2: { row: 4, col: 1 }, // 寅
  1: { row: 4, col: 2 }, // 丑
  0: { row: 4, col: 3 }, // 子
  11: { row: 4, col: 4 }, // 亥
};

/** 计算某地支宫位的三方四正（本宫、对宫、三合宫）。 */
export function getSanFangSiZheng(branch: number): {
  self: number;
  opposite: number;
  triads: [number, number];
  all: Set<number>;
} {
  const opposite = (branch + 6) % 12;
  const triadA = (branch + 4) % 12;
  const triadB = (branch + 8) % 12;
  return {
    self: branch,
    opposite,
    triads: [triadA, triadB],
    all: new Set([branch, opposite, triadA, triadB]),
  };
}

export const LEAP_MONTH_OPTIONS: Array<{ value: LunarMonthPolicy; label: string }> = [
  { value: 'split', label: '月中分割（默认：前半月归上月，后半月归下月）' },
  { value: 'origin-month', label: '均归本月（视同正月初一后原月）' },
  { value: 'next-month', label: '全归下月' },
  { value: 'prev-month', label: '全归上月' },
];

export const PATTERN_LEVEL_TEXT: Record<'excellent' | 'good' | 'neutral' | 'caution', string> = {
  excellent: '上格',
  good: '吉格',
  neutral: '中性',
  caution: '警示',
};
