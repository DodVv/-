/* 农历 ⇄ 公历换算（前端离线版）
 * 数据由 server-chart 的 lunar-javascript 逐月导出，并与该库逐日校验一致。
 * 受理区间 1900–2050，超出直接返回 null —— 绝不静默滚动到相邻日期。
 * 编码：每年 [农历年, 闰月月份(0=无), 月长掩码(bit0..11=正月..腊月, bit12=闰月, 1=30天), 正月初一距基准日天数]
 * 基准日：1900-01-31（农历 1900 年正月初一）
 */
(function (root) {
  'use strict';
  var ZQK = root.ZQK = root.ZQK || {};

  var MIN_YEAR = 1900;
  var MAX_YEAR = 2050;
  var BASE = { y: 1900, m: 1, d: 31 };
  var TABLE = [
  [1900,8,0xbd2,0],
  [1901,0,0x752,384],
  [1902,0,0xea5,738],
  [1903,5,0xb2a,1093],
  [1904,0,0x64b,1476],
  [1905,0,0xa9b,1830],
  [1906,4,0x1aa6,2185],
  [1907,0,0x56a,2569],
  [1908,0,0xb59,2923],
  [1909,2,0xbaa,3278],
  [1910,0,0x752,3662],
  [1911,6,0xda5,4016],
  [1912,0,0xb25,4400],
  [1913,0,0xa4b,4754],
  [1914,5,0x1a4b,5108],
  [1915,0,0x2ad,5492],
  [1916,0,0x56b,5846],
  [1917,2,0x5b5,6201],
  [1918,0,0xda9,6585],
  [1919,7,0x1e92,6940],
  [1920,0,0xe92,7324],
  [1921,0,0xd25,7678],
  [1922,5,0xd2d,8032],
  [1923,0,0xa56,8416],
  [1924,0,0x2b6,8770],
  [1925,4,0x1ad5,9124],
  [1926,0,0x6d4,9509],
  [1927,0,0xea9,9863],
  [1928,2,0xf4a,10218],
  [1929,0,0xe92,10602],
  [1930,6,0x6a6,10956],
  [1931,0,0x52b,11339],
  [1932,0,0xa57,11693],
  [1933,5,0x1956,12048],
  [1934,0,0xb5a,12432],
  [1935,0,0x6d4,12787],
  [1936,3,0x1761,13141],
  [1937,0,0x749,13525],
  [1938,7,0x1b13,13879],
  [1939,0,0xa93,14263],
  [1940,0,0x52b,14617],
  [1941,6,0x151b,14971],
  [1942,0,0xaad,15355],
  [1943,0,0x56a,15710],
  [1944,4,0x1da5,16064],
  [1945,0,0xba4,16449],
  [1946,0,0xb49,16803],
  [1947,2,0xd4b,17157],
  [1948,0,0xa95,17541],
  [1949,7,0xaad,17895],
  [1950,0,0x536,18279],
  [1951,0,0xaad,18633],
  [1952,5,0x1aca,18988],
  [1953,0,0x5b2,19372],
  [1954,0,0xda5,19726],
  [1955,3,0x1ea2,20081],
  [1956,0,0xd4a,20465],
  [1957,8,0x595,20819],
  [1958,0,0xa97,21202],
  [1959,0,0x556,21557],
  [1960,6,0x575,21911],
  [1961,0,0xad5,22295],
  [1962,0,0x6d2,22650],
  [1963,4,0x755,23004],
  [1964,0,0xea5,23388],
  [1965,0,0x64a,23743],
  [1966,3,0x64f,24096],
  [1967,0,0xa9b,24480],
  [1968,7,0xada,24835],
  [1969,0,0x56a,25219],
  [1970,0,0xb69,25573],
  [1971,5,0xbb2,25928],
  [1972,0,0xb52,26312],
  [1973,0,0xb25,26666],
  [1974,4,0xb2b,27020],
  [1975,0,0xa4b,27404],
  [1976,8,0xaab,27758],
  [1977,0,0x2ad,28142],
  [1978,0,0x56d,28496],
  [1979,6,0x15a9,28851],
  [1980,0,0xda9,29235],
  [1981,0,0xd92,29590],
  [1982,4,0xe95,29944],
  [1983,0,0xd25,30328],
  [1984,10,0xe4d,30682],
  [1985,0,0xa56,31066],
  [1986,0,0x2b6,31420],
  [1987,6,0x2f5,31774],
  [1988,0,0x6d5,32158],
  [1989,0,0xea9,32513],
  [1990,5,0xf52,32868],
  [1991,0,0xe92,33252],
  [1992,0,0xd26,33606],
  [1993,3,0x52e,33960],
  [1994,0,0xa57,34343],
  [1995,8,0xad6,34698],
  [1996,0,0x35a,35082],
  [1997,0,0x6d5,35436],
  [1998,5,0xb69,35791],
  [1999,0,0x749,36175],
  [2000,0,0x693,36529],
  [2001,4,0xa9b,36883],
  [2002,0,0x52b,37267],
  [2003,0,0xa5b,37621],
  [2004,2,0xaae,37976],
  [2005,0,0x56a,38360],
  [2006,7,0xdd5,38714],
  [2007,0,0xba4,39099],
  [2008,0,0xb49,39453],
  [2009,5,0xd53,39807],
  [2010,0,0xa95,40191],
  [2011,0,0x52d,40545],
  [2012,4,0x55d,40899],
  [2013,0,0xab5,41283],
  [2014,9,0xbaa,41638],
  [2015,0,0x5d2,42022],
  [2016,0,0xda5,42376],
  [2017,6,0x1e8a,42731],
  [2018,0,0xd4a,43115],
  [2019,0,0xc95,43469],
  [2020,4,0xa9e,43823],
  [2021,0,0x556,44207],
  [2022,0,0xab5,44561],
  [2023,2,0xada,44916],
  [2024,0,0x6d2,45300],
  [2025,6,0x765,45654],
  [2026,0,0x725,46038],
  [2027,0,0x64b,46392],
  [2028,5,0x657,46746],
  [2029,0,0xcab,47130],
  [2030,0,0x55a,47485],
  [2031,3,0x56e,47839],
  [2032,0,0xb69,48223],
  [2033,11,0xf52,48578],
  [2034,0,0xb52,48962],
  [2035,0,0xb25,49316],
  [2036,6,0x1d0b,49670],
  [2037,0,0xa4b,50054],
  [2038,0,0x4ab,50408],
  [2039,5,0x2bb,50762],
  [2040,0,0x5ad,51146],
  [2041,0,0xb6a,51501],
  [2042,2,0xdaa,51856],
  [2043,0,0xd92,52240],
  [2044,7,0xea5,52594],
  [2045,0,0xd25,52978],
  [2046,0,0xa55,53332],
  [2047,5,0x1a4d,53686],
  [2048,0,0x4b6,54070],
  [2049,0,0x5b5,54424],
  [2050,3,0x16d2,54779],
  ];

  var DAY_CN = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
    '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
    '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
  var MONTH_CN = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];

  function toDayNumber(y, m, d) {
    if (!isInt(y) || !isInt(m) || !isInt(d)) return null;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, m - 1, d);
    var probe = new Date(t);
    if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
    return Math.round(t / 86400000);
  }
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }

  function rowOf(lunarYear) {
    var idx = lunarYear - MIN_YEAR;
    if (idx < 0 || idx >= TABLE.length) return null;
    return TABLE[idx];
  }

  function monthLength(row, month, isLeap) {
    if (isLeap) {
      if (row[1] !== month) return 0;
      return (row[2] & (1 << 12)) ? 30 : 29;
    }
    if (month < 1 || month > 12) return 0;
    return (row[2] & (1 << (month - 1))) ? 30 : 29;
  }

  /** 公历 → 农历。非法输入或超出区间返回 null。 */
  function solarToLunar(y, m, d) {
    var dayNum = toDayNumber(y, m, d);
    if (dayNum === null) return null;
    var baseNum = toDayNumber(BASE.y, BASE.m, BASE.d);
    var offset = dayNum - baseNum;
    if (offset < 0) return null;

    var lunarYear = MIN_YEAR;
    var row = rowOf(lunarYear);
    while (row) {
      var next = rowOf(lunarYear + 1);
      var span = next ? next[3] - row[3] : 400;
      if (offset < span) break;
      offset -= span;
      lunarYear += 1;
      row = next;
    }
    if (!row) return null;

    var cursor = offset;
    var leapMonth = row[1];
    for (var mth = 1; mth <= 12; mth++) {
      var len = monthLength(row, mth, false);
      if (cursor < len) return { year: lunarYear, month: mth, day: cursor + 1, isLeapMonth: false };
      cursor -= len;
      if (leapMonth === mth) {
        var leapLen = monthLength(row, mth, true);
        if (cursor < leapLen) return { year: lunarYear, month: mth, day: cursor + 1, isLeapMonth: true };
        cursor -= leapLen;
      }
    }
    return null;
  }

  /** 农历 → 公历。闰月不存在或当月无此日返回 null。 */
  function lunarToSolar(y, month, day, isLeapMonth) {
    var row = rowOf(y);
    if (!row || !isInt(month) || !isInt(day)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 30) return null;
    var len = monthLength(row, month, !!isLeapMonth);
    if (!len || day > len) return null;

    var cursor = row[3];
    var leapMonth = row[1];
    for (var mth = 1; mth < month; mth++) {
      cursor += monthLength(row, mth, false);
      if (leapMonth === mth) cursor += monthLength(row, mth, true);
    }
    cursor += day - 1;
    if (isLeapMonth) cursor += monthLength(row, month, false);

    var baseNum = toDayNumber(BASE.y, BASE.m, BASE.d);
    var dt = new Date((baseNum + cursor) * 86400000);
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  function lunarDayName(day) { return DAY_CN[day - 1] || ''; }
  function lunarMonthName(month, isLeapMonth) { return (isLeapMonth ? '闰' : '') + (MONTH_CN[month - 1] || ''); }

  /** 形如「十月初三」「闰六月初一」 */
  function lunarDateText(lunar) {
    if (!lunar) return '';
    return lunarMonthName(lunar.month, lunar.isLeapMonth) + lunarDayName(lunar.day);
  }

  /** 该公历年月的天数（用于生日轨最大位） */
  function solarMonthDays(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  ZQK.LunarCal = {
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    solarToLunar: solarToLunar,
    lunarToSolar: lunarToSolar,
    monthDayCount: function (y, m, isLeapMonth) {
      var row = rowOf(y);
      return row ? monthLength(row, m, !!isLeapMonth) : 0;
    },
    leapMonthOf: function (y) { var row = rowOf(y); return row ? row[1] : 0; },
    dayName: lunarDayName,
    monthName: lunarMonthName,
    dateText: lunarDateText,
    solarMonthDays: solarMonthDays,
    DAY_CN: DAY_CN,
    MONTH_CN: MONTH_CN
  };
})(typeof window !== 'undefined' ? window : globalThis);
