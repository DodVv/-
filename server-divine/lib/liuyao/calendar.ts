import { Solar } from 'lunar-javascript';
import { BRANCHES, BRANCH_ELEMENT } from './constants';
import type { LunarDateContext } from './types';

/**
 * 严格解析带东八区偏移或 UTC 偏移的 ISO 时间，统一换算为 Asia/Shanghai（UTC+8）墙上时间。
 * 不接受无时区偏移的裸时间，避免前后端/服务器时区不一致导致月建、日辰或起卦时辰偏移。
 */
const ISO_TZ_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export function parseShanghaiWallTime(isoDatetime: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const m = ISO_TZ_RE.exec(isoDatetime.trim());
  if (!m) {
    throw new RangeError(
      'datetime 必须是带时区偏移的 ISO 8601 字符串（例如 2026-12-08T11:00:00+08:00）',
    );
  }
  const isoStr = isoDatetime.trim();
  const parsedMs = Date.parse(isoStr);
  if (!Number.isFinite(parsedMs)) {
    throw new RangeError('datetime 不是有效的日期时间');
  }

  // Date.parse 会把 2 月 30 日等不存在的日期归一化，必须与原始公历日期逐项核对。
  // 注意：不能用 UTC 日期比较，因为时区偏移会导致 UTC 日期与本地日期不同。
  // 正确做法：用输入的年月日构造一个 UTC 日期，检查是否被归一化。
  const datePart = isoStr.split('T')[0];
  const [inputYear, inputMonth, inputDay] = datePart.split('-').map(Number);
  const utcCheck = new Date(Date.UTC(inputYear, inputMonth - 1, inputDay));
  if (utcCheck.getUTCFullYear() !== inputYear || utcCheck.getUTCMonth() + 1 !== inputMonth || utcCheck.getUTCDate() !== inputDay) {
    throw new RangeError(`datetime 包含不存在的日期：${datePart}`);
  }

  // 统一加 +8 小时，用 UTC 读取即可得到 Asia/Shanghai 墙上时间（无夏令时偏移问题）
  const sh = new Date(parsedMs + 8 * 3600_000);
  const year = sh.getUTCFullYear();
  if (year < 1900 || year > 2100) {
    throw new RangeError('年份仅支持 1900–2100');
  }
  return {
    year,
    month: sh.getUTCMonth() + 1,
    day: sh.getUTCDate(),
    hour: sh.getUTCHours(),
    minute: sh.getUTCMinutes(),
    second: sh.getUTCSeconds(),
  };
}

/**
 * 使用 lunar-javascript 获取六爻断卦所需的精确历法上下文：
 * - 月建：按节气切换（EightChar.getMonthZhi），非农历初一
 * - 日辰：当日干支及六甲旬空
 * - 农历月日：供时间起卦使用
 */
export function resolveLunarContext(isoDatetime: string): LunarDateContext {
  const w = parseShanghaiWallTime(isoDatetime);
  const solar = Solar.fromYmdHms(w.year, w.month, w.day, w.hour, w.minute, w.second);
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const yearPillar = eightChar.getYear();
  const monthPillar = eightChar.getMonth();
  const dayPillar = eightChar.getDay();
  const hourPillar = eightChar.getTime();

  const monthBranch = eightChar.getMonthZhi();
  const dayStem = eightChar.getDayGan();
  const dayBranch = eightChar.getDayZhi();

  const xunKongStr = eightChar.getDayXunKong(); // 例如 '戌亥'
  const xunKong: [string, string] =
    xunKongStr && xunKongStr.length >= 2
      ? [xunKongStr[0], xunKongStr[1]]
      : ['戌', '亥'];

  const rawLunarMonth = lunar.getMonth();
  const isLeapMonth = rawLunarMonth < 0;
  const lunarMonth = Math.abs(rawLunarMonth);
  const lunarDay = lunar.getDay();

  // 年支索引（按农历年/干支年地支），用于时间起卦取地支数（子=1..亥=12）
  const yearBranchChar = yearPillar.slice(1);
  const hourBranchChar = hourPillar.slice(1);
  const yearBranchIndex = BRANCHES.indexOf(yearBranchChar as (typeof BRANCHES)[number]);
  const hourBranchIndex = BRANCHES.indexOf(hourBranchChar as (typeof BRANCHES)[number]);

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    isoDatetime,
    solarText: `${w.year}-${pad(w.month)}-${pad(w.day)} ${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)} +08:00`,
    lunarText: `${lunar.getYearInGanZhiExact()}年 ${isLeapMonth ? '闰' : ''}${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    lunarYear: lunar.getYear(),
    lunarMonth,
    lunarDay,
    isLeapMonth,
    yearBranchIndex: yearBranchIndex >= 0 ? yearBranchIndex : 0,
    hourBranchIndex: hourBranchIndex >= 0 ? hourBranchIndex : 0,
    fourPillars: {
      year: yearPillar,
      month: monthPillar,
      day: dayPillar,
      hour: hourPillar,
    },
    monthBranch,
    monthElement: BRANCH_ELEMENT[monthBranch],
    dayStem,
    dayBranch,
    dayElement: BRANCH_ELEMENT[dayBranch],
    xunKong,
  };
}
