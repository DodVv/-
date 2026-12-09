import { generateChart, type LunarMonthPolicy } from '../../lib/ziwei/algorithm';
import { PROVINCES } from '../../lib/ziwei/cities';
import { detectPatterns, getMingGongSummary, type Pattern } from '../../lib/ziwei/patterns';
import { formToBirthInfo, formToTrueSolarTime } from '../../lib/ziwei/share';
import type { BirthFormState, BirthInfo, DaXian, ZiweiChart } from '../../lib/ziwei/types';
import { BadRequestError } from '../errors';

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

/**
 * 提取命盘的客观分析骨架（格局、命宫特征、四化、当前大限），
 * 供排盘结果直接展示及后续大模型分析复用。
 */
export function analyzeChart(chart: ZiweiChart): ChartAnalysis {
  const mingSummary = getMingGongSummary(chart);
  const patterns = detectPatterns(chart);
  const siHua: ChartAnalysisSiHua[] = [...chart.palaces]
    .sort((a, b) => a.branch - b.branch)
    .flatMap((p) =>
      p.stars
        .filter((s) => Boolean(s.siHua))
        .map((s) => ({
          palaceName: p.name,
          palaceBranch: p.branch,
          starName: s.name,
          siHua: s.siHua as string,
        })),
    );
  const currentDaXian =
    chart.currentDaXianIndex >= 0 && chart.currentDaXianIndex < chart.daXians.length
      ? chart.daXians[chart.currentDaXianIndex]
      : null;

  return {
    mingSummary,
    patterns,
    siHua,
    currentAge: chart.currentAge,
    currentDaXian,
  };
}

export interface ChartInput {
  name?: string;
  gender: 'male' | 'female';
  year: number;
  month: number;
  day: number;
  clockHour?: number | null;
  clockMinute?: number | null;
  unknownTime?: boolean;
  longitude?: number | null;
  city?: string;
  province?: string;
  leapMonth?: LunarMonthPolicy;
}

export interface ChartMeta {
  /** 是否真的做了真太阳时校正（有钟点且有经度） */
  trueSolarUsed: boolean;
  longitude: number;
  longitudeCorrectionMinutes: number;
  equationOfTimeMinutes: number;
  totalCorrectionMinutes: number;
  /** 时辰支索引 0–11 */
  branch: number;
  /** 排盘日相对用户输入公历日的偏移（-1/0/+1） */
  dayOffset: number;
  unknownTime: boolean;
  leapMonth: LunarMonthPolicy;
  warnings: string[];
}

export interface ChartResult {
  birthInfo: BirthInfo;
  chart: ZiweiChart;
  meta: ChartMeta;
  analysis: ChartAnalysis;
}

function lookupCityLongitude(city: string | undefined): { longitude: number; matched: string; ambiguous: boolean } | undefined {
  if (!city) return undefined;
  const target = city.trim();
  if (!target) return undefined;
  const hits: { longitude: number; matched: string }[] = [];
  for (const province of PROVINCES) {
    for (const c of province.cities) {
      if (c.name === target || c.name.includes(target) || target.includes(c.name)) {
        hits.push({ longitude: c.longitude, matched: c.name });
      }
    }
  }
  if (!hits.length) return undefined;
  return { ...hits[0], ambiguous: hits.length > 1 };
}

function dayDiff(from: { year: number; month: number; day: number }, to: { year: number; month: number; day: number }): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / 86_400_000);
}

/**
 * HTTP 输入 → 命盘。
 *
 * 复用上游 Web 表单的同一条路径（`formToBirthInfo` → `generateChart`）：
 * 真太阳时校正、晚子时换日、闰月口径全部按引擎既有规则处理，不在 API 层另写一套。
 */
export function buildChart(input: ChartInput): ChartResult {
  const warnings: string[] = [];
  const unknownTime = input.unknownTime === true;

  if (!unknownTime) {
    if (input.clockHour == null || input.clockMinute == null) {
      throw new BadRequestError(
        'CLOCK_REQUIRED',
        'clockHour / clockMinute 必填；若确实不知道出生时辰，请传 unknownTime: true',
      );
    }
    if (!Number.isInteger(input.clockHour) || input.clockHour < 0 || input.clockHour > 23) {
      throw new BadRequestError('INVALID_CLOCK', 'clockHour 必须是 0–23 的整数');
    }
    if (!Number.isInteger(input.clockMinute) || input.clockMinute < 0 || input.clockMinute > 59) {
      throw new BadRequestError('INVALID_CLOCK', 'clockMinute 必须是 0–59 的整数');
    }
  }

  // 经度优先级：显式 longitude > 城市名自动匹配 > 无（不校正）
  let longitude: number | undefined =
    input.longitude != null && Number.isFinite(input.longitude) ? input.longitude : undefined;
  if (longitude != null && (longitude < -180 || longitude > 180)) {
    throw new BadRequestError('INVALID_LONGITUDE', 'longitude 必须在 -180–180 之间');
  }
  if (longitude == null && input.city) {
    const hit = lookupCityLongitude(input.city);
    if (hit) {
      longitude = hit.longitude;
      warnings.push(`出生地经度按「${input.city}」匹配为 ${hit.longitude}°（${hit.matched}）`);
      if (hit.ambiguous) warnings.push('城市名匹配到多处，已取第一个；如需精确请显式传 longitude');
    } else {
      warnings.push(`未能匹配城市「${input.city}」的经度，按未校正处理`);
    }
  }
  if (!unknownTime && longitude == null) {
    warnings.push('未提供出生地经度：按钟表时间取时辰，未做真太阳时校正');
  }

  const clockHour = unknownTime ? 0 : (input.clockHour as number);
  const clockMinute = unknownTime ? 0 : (input.clockMinute as number);

  const form: BirthFormState = {
    name: input.name ?? '',
    year: String(input.year),
    month: String(input.month),
    day: String(input.day),
    clockHour: String(clockHour),
    clockMinute: String(clockMinute),
    unknownTime,
    // 只有具备经度时才启用真太阳时校正；单独传 province 不得触发默认经度校正。
    province: longitude != null ? (input.province || '出生地') : '',
    city: input.city ?? '',
    longitude: longitude ?? 120,
    gender: input.gender,
  };

  if (unknownTime) {
    warnings.push('时辰不详：按子时（23:00–00:59）排盘，命盘与解读需注明该前提');
  }

  const birthInfo = formToBirthInfo(form);

  let chart: ZiweiChart;
  try {
    chart = generateChart(birthInfo, { leapMonth: input.leapMonth });
  } catch (err) {
    if (err instanceof RangeError) {
      throw new BadRequestError('ENGINE_REJECTED', err.message);
    }
    throw err;
  }

  const solar = formToTrueSolarTime(form);
  const trueSolarUsed = !unknownTime && solar.corrected;
  const dayOffset = dayDiff(
    { year: input.year, month: input.month, day: input.day },
    { year: birthInfo.year, month: birthInfo.month, day: birthInfo.day },
  );
  if (dayOffset !== 0) {
    warnings.push(
      `排盘日已调整 ${dayOffset > 0 ? '+' : ''}${dayOffset} 天（真太阳时跨日 / 晚子时换日）：${birthInfo.year}-${birthInfo.month}-${birthInfo.day}`,
    );
  }

  return {
    birthInfo,
    chart,
    analysis: analyzeChart(chart),
    meta: {
      trueSolarUsed,
      longitude: longitude ?? 120,
      longitudeCorrectionMinutes: solar.longitudeCorrectionMinutes,
      equationOfTimeMinutes: solar.equationOfTimeMinutes,
      totalCorrectionMinutes: solar.totalCorrectionMinutes,
      branch: birthInfo.hour,
      dayOffset,
      unknownTime,
      leapMonth: (chart as unknown as { leapMonthPolicy?: LunarMonthPolicy }).leapMonthPolicy ?? input.leapMonth ?? 'split',
      warnings,
    },
  };
}
