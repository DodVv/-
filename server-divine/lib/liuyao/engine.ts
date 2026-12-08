import {
  BRANCH_CHONG,
  BRANCH_ELEMENT,
  BRANCH_HE,
  DAY_STEM_LIU_SHEN_START,
  ELEMENT_KE,
  ELEMENT_SHENG,
  HEXAGRAM_MAP,
  JIN_SHEN_PAIRS,
  LIU_SHEN_ORDER,
  SIX_CHONG_HEXAGRAMS,
  SIX_HE_HEXAGRAMS,
  TRIGRAMS,
  TRIGRAM_BY_NUMBER,
  TUI_SHEN_PAIRS,
  getPalacePureHexagram,
  resolveLiuQin,
} from './constants';
import { resolveLunarContext } from './calendar';
import type {
  FuShenInfo,
  HexagramInfo,
  LiuQin,
  LiuyaoChart,
  LiuyaoInput,
  LiuyaoRuleAnalysis,
  LunarDateContext,
  WuXing,
  YaoLine,
  YaoThrowValue,
} from './types';

const ALL_LIU_QIN: LiuQin[] = ['父母', '兄弟', '子孙', '妻财', '官鬼'];
const POS_NAMES = ['初', '二', '三', '四', '五', '上'] as const;

interface RawYaoStemBranch {
  stem: string;
  branch: string;
  element: WuXing;
  liuQin: LiuQin;
}

function getHexagramStemBranches(hex: HexagramInfo, palaceElement: WuXing): RawYaoStemBranch[] {
  const lower = TRIGRAMS[hex.lowerTrigram];
  const upper = TRIGRAMS[hex.upperTrigram];

  const items: Array<{ stem: string; branch: string }> = [
    { stem: lower.innerStem, branch: lower.innerBranches[0] },
    { stem: lower.innerStem, branch: lower.innerBranches[1] },
    { stem: lower.innerStem, branch: lower.innerBranches[2] },
    { stem: upper.outerStem, branch: upper.outerBranches[0] },
    { stem: upper.outerStem, branch: upper.outerBranches[1] },
    { stem: upper.outerStem, branch: upper.outerBranches[2] },
  ];

  return items.map(({ stem, branch }) => {
    const element = BRANCH_ELEMENT[branch];
    return {
      stem,
      branch,
      element,
      liuQin: resolveLiuQin(palaceElement, element),
    };
  });
}

function formatYaoLabel(pos: number, yinYang: 0 | 1): string {
  const numWord = yinYang === 1 ? '九' : '六';
  if (pos === 1) return `初${numWord}`;
  if (pos === 6) return `上${numWord}`;
  return `${POS_NAMES[pos - 1]}${numWord}`;
}

function classifyChangedRelation(
  origBranch: string,
  origElement: WuXing,
  changedBranch: string,
  changedElement: WuXing,
): NonNullable<YaoLine['changed']>['relationToOriginal'] {
  if (origBranch === changedBranch) return '伏吟';
  const pair = `${origBranch}->${changedBranch}`;
  if (JIN_SHEN_PAIRS.has(pair)) return '化进神';
  if (TUI_SHEN_PAIRS.has(pair)) return '化退神';
  if (ELEMENT_SHENG[changedElement] === origElement) return '回头生';
  if (ELEMENT_KE[changedElement] === origElement) return '回头克';
  if (ELEMENT_SHENG[origElement] === changedElement) return '化泄';
  if (ELEMENT_KE[origElement] === changedElement) return '化耗';
  return '比和';
}

function isWangInMonth(element: WuXing, monthElement: WuXing): boolean {
  return element === monthElement || ELEMENT_SHENG[monthElement] === element;
}

function resolveLineStatuses(
  branch: string,
  element: WuXing,
  isMoving: boolean,
  cal: LunarDateContext,
): string[] {
  const statuses: string[] = [];

  if (cal.xunKong.includes(branch)) statuses.push('旬空');

  if (branch === cal.monthBranch) {
    statuses.push('临月建');
  } else if (BRANCH_CHONG[cal.monthBranch] === branch) {
    statuses.push('月破');
  } else if (ELEMENT_SHENG[cal.monthElement] === element) {
    statuses.push('月生');
  } else if (ELEMENT_KE[cal.monthElement] === element) {
    statuses.push('月克');
  }

  if (branch === cal.dayBranch) {
    statuses.push('临日建');
  } else if (BRANCH_CHONG[cal.dayBranch] === branch) {
    if (isMoving) {
      statuses.push('日冲');
    } else {
      statuses.push(isWangInMonth(element, cal.monthElement) ? '暗动' : '日破');
    }
  } else {
    if (BRANCH_HE[cal.dayBranch] === branch) statuses.push('日合');
    if (ELEMENT_SHENG[cal.dayElement] === element) statuses.push('日生');
    else if (ELEMENT_KE[cal.dayElement] === element) statuses.push('日克');
  }

  return statuses;
}

export function recommendYongShen(question: string): LiuQin[] {
  const q = question.trim();
  if (/(考|学|证|论文|offer|入职|签约|合同|房|车|买房|文档|批文)/i.test(q)) {
    return ['父母', '官鬼'];
  }
  if (/(财|钱|薪|工资|奖金|生意|创业|合作收益|收入|副业)/.test(q)) {
    return ['妻财', '子孙'];
  }
  if (/(工作|职业|跳槽|升职|面试|事业|领导|官司|诉讼|项目)/.test(q)) {
    return ['官鬼', '父母'];
  }
  if (/(感情|恋爱|婚姻|对象|复合|桃花|伴侣)/.test(q)) {
    return ['妻财', '官鬼'];
  }
  if (/(健康|身体|睡眠|焦虑|压力|安全|风险|化解)/.test(q)) {
    return ['子孙', '官鬼'];
  }
  if (/(朋友|同事|合伙|竞争|兄弟|姐妹)/.test(q)) {
    return ['兄弟'];
  }
  return ['官鬼', '妻财'];
}

/** 时间起卦（年支数 + 农历月 + 农历日；加时支数；取上卦、下卦与一动爻）。 */
export function castThrowsByTime(cal: LunarDateContext): YaoThrowValue[] {
  const yearNum = cal.yearBranchIndex + 1;
  const monthNum = cal.lunarMonth;
  const dayNum = cal.lunarDay;
  const hourNum = cal.hourBranchIndex + 1;

  const upperNum = ((yearNum + monthNum + dayNum - 1) % 8) + 1;
  const lowerNum = ((yearNum + monthNum + dayNum + hourNum - 1) % 8) + 1;
  const movingPos = ((yearNum + monthNum + dayNum + hourNum - 1) % 6) + 1;

  const lowerBits = TRIGRAM_BY_NUMBER[lowerNum].bits;
  const upperBits = TRIGRAM_BY_NUMBER[upperNum].bits;
  const bits: Array<0 | 1> = [...lowerBits, ...upperBits];

  return bits.map((bit, idx) => {
    const pos = idx + 1;
    if (pos === movingPos) {
      return bit === 1 ? 9 : 6;
    }
    return bit === 1 ? 7 : 8;
  });
}

/** 模拟真实三枚铜钱投掷 6 次（每次 3 枚硬币，背=3 字=2，求和得 6/7/8/9）。 */
export function simulateCoinThrows(randomFn: () => number = Math.random): YaoThrowValue[] {
  const res: YaoThrowValue[] = [];
  for (let i = 0; i < 6; i++) {
    let sum = 0;
    for (let c = 0; c < 3; c++) {
      sum += randomFn() < 0.5 ? 2 : 3;
    }
    res.push(sum as YaoThrowValue);
  }
  return res;
}

function validateCoinThrows(throws: unknown): YaoThrowValue[] {
  if (!Array.isArray(throws) || throws.length !== 6) {
    throw new RangeError('手摇铜钱起卦（method=coin）必须提供长度为 6 的 throws 数组（自初爻至上爻）');
  }
  const valid = new Set([6, 7, 8, 9]);
  for (let i = 0; i < 6; i++) {
    if (!valid.has(throws[i])) {
      throw new RangeError(`throws[${i}] 必须是 6（老阴）、7（少阳）、8（少阴）或 9（老阳）`);
    }
  }
  return throws as YaoThrowValue[];
}

function buildRuleAnalysis(
  benGua: HexagramInfo,
  bianGua: HexagramInfo | null,
  lines: YaoLine[],
  question: string,
  cal: LunarDateContext,
): LiuyaoRuleAnalysis {
  const presentLiuQin = new Set(lines.map((l) => l.liuQin));
  const missingLiuQin = ALL_LIU_QIN.filter((q) => !presentLiuQin.has(q));
  const movingPositions = lines.filter((l) => l.isMoving).map((l) => l.position);

  const isSixHe = SIX_HE_HEXAGRAMS.has(benGua.name);
  const isSixChong = SIX_CHONG_HEXAGRAMS.has(benGua.name);

  let isFuYin = false;
  let isFanYin = false;
  if (bianGua && movingPositions.length > 0) {
    isFuYin = lines.some((l) => l.changed && l.changed.branch === l.branch);
    isFanYin = lines.every((l) => !l.changed || BRANCH_CHONG[l.branch] === l.changed.branch)
      && lines.some((l) => l.changed && BRANCH_CHONG[l.branch] === l.changed.branch);
  }

  const highlights: string[] = [];
  highlights.push(
    `本卦「${benGua.name}」属${benGua.palaceName}（五行属${benGua.palaceElement}·${benGua.rank}），世在${benGua.shiPosition}爻、应在${benGua.yingPosition}爻。`,
  );
  if (bianGua) {
    highlights.push(`动爻为第 ${movingPositions.join('、')} 爻，变卦「${bianGua.name}」（${bianGua.palaceName}）。`);
  } else {
    highlights.push('六爻皆静（无动爻），以本卦世应、月建日辰旺衰为主参。');
  }
  highlights.push(
    `起卦历法：${cal.monthBranch}月 ${cal.dayStem}${cal.dayBranch}日（旬空：${cal.xunKong.join('')}）。`,
  );

  if (isSixHe) highlights.push('本卦为「六合卦」，主事势趋向和合、稳固或牵连持续。');
  if (isSixChong) highlights.push('本卦为「六冲卦」，主事情变动较快、决断明显或易离散。');

  const shiLine = lines[benGua.shiPosition - 1];
  const yingLine = lines[benGua.yingPosition - 1];
  highlights.push(
    `世爻（${shiLine.liuQin}${shiLine.ganZhi}·${shiLine.liuShen}${shiLine.statuses.length ? `，${shiLine.statuses.join('/')}` : ''}），应爻（${yingLine.liuQin}${yingLine.ganZhi}${yingLine.statuses.length ? `，${yingLine.statuses.join('/')}` : ''}）。`,
  );

  for (const line of lines) {
    if (line.changed) {
      highlights.push(
        `第${line.position}爻（${line.liuQin}${line.ganZhi}）发动化「${line.changed.liuQin}${line.changed.ganZhi}」，呈「${line.changed.relationToOriginal}」。`,
      );
    }
    if (line.fuShen) {
      highlights.push(
        `本卦缺「${line.fuShen.liuQin}」，借本宫${line.fuShen.fromHexagram}第${line.position}爻「${line.fuShen.stem}${line.fuShen.branch}」为伏神。`,
      );
    }
  }

  // 初步态势标签（结构化约束，供大模型润色与用户参考）
  let positiveScore = 0;
  let cautionScore = 0;
  if (isSixHe) positiveScore += 1;
  if (isSixChong) cautionScore += 1;
  if (shiLine.statuses.some((s) => s === '临月建' || s === '临日建' || s === '月生' || s === '日生' || s === '日合')) {
    positiveScore += 1;
  }
  if (shiLine.statuses.some((s) => s === '月破' || s === '日破' || s === '旬空' || s === '月克')) {
    cautionScore += 1;
  }
  for (const line of lines) {
    if (line.changed?.relationToOriginal === '回头生' || line.changed?.relationToOriginal === '化进神') {
      positiveScore += 1;
    }
    if (line.changed?.relationToOriginal === '回头克' || line.changed?.relationToOriginal === '化退神') {
      cautionScore += 1;
    }
  }

  let trendTag: LiuyaoRuleAnalysis['trendTag'] = '平稳';
  if (movingPositions.length >= 3 || isSixChong) {
    trendTag = positiveScore > cautionScore + 1 ? '偏吉' : '变动较大';
  } else if (positiveScore > cautionScore) {
    trendTag = '偏吉';
  } else if (cautionScore > positiveScore) {
    trendTag = '需谨慎';
  }

  return {
    missingLiuQin,
    movingPositions,
    isSixHe,
    isSixChong,
    isFuYin,
    isFanYin,
    highlights,
    recommendedYongShen: recommendYongShen(question),
    trendTag,
  };
}

/** 六爻纳甲起卦与装卦主入口。 */
export function buildLiuyaoChart(input: LiuyaoInput): LiuyaoChart {
  const question = input.question.trim();
  if (!question) {
    throw new RangeError('question 不能为空');
  }
  if (question.length > 200) {
    throw new RangeError('question 不能超过 200 字符');
  }

  const calendar = resolveLunarContext(input.datetime);
  const throws: YaoThrowValue[] =
    input.method === 'time' ? castThrowsByTime(calendar) : validateCoinThrows(input.throws);

  const benBits = throws.map((v) => (v === 7 || v === 9 ? 1 : 0)) as Array<0 | 1>;
  const benCode = benBits.join('');
  const benGua = HEXAGRAM_MAP[benCode];
  if (!benGua) {
    throw new Error(`未找到对应本卦编码: ${benCode}`);
  }

  const hasMoving = throws.some((v) => v === 6 || v === 9);
  const bianBits = throws.map((v) => {
    if (v === 6) return 1;
    if (v === 9) return 0;
    return v === 7 ? 1 : 0;
  }) as Array<0 | 1>;
  const bianGua = hasMoving ? HEXAGRAM_MAP[bianBits.join('')] : null;

  const benRawLines = getHexagramStemBranches(benGua, benGua.palaceElement);
  // 铁律：变卦六亲亦以本卦所属宫之五行为「我」
  const bianRawLines = bianGua ? getHexagramStemBranches(bianGua, benGua.palaceElement) : null;

  const presentLiuQin = new Set(benRawLines.map((x) => x.liuQin));
  const missingSet = new Set(ALL_LIU_QIN.filter((q) => !presentLiuQin.has(q)));
  const pureHex = getPalacePureHexagram(benGua.palace);
  const pureRawLines = missingSet.size > 0 ? getHexagramStemBranches(pureHex, benGua.palaceElement) : null;

  const liuShenStart = DAY_STEM_LIU_SHEN_START[calendar.dayStem] ?? 0;

  const lines: YaoLine[] = throws.map((rawValue, idx) => {
    const position = idx + 1;
    const yinYang = benBits[idx];
    const isMoving = rawValue === 6 || rawValue === 9;
    const raw = benRawLines[idx];

    let fuShen: FuShenInfo | undefined;
    if (pureRawLines && missingSet.has(pureRawLines[idx].liuQin)) {
      const f = pureRawLines[idx];
      fuShen = {
        liuQin: f.liuQin,
        stem: f.stem,
        branch: f.branch,
        element: f.element,
        fromHexagram: pureHex.name,
      };
    }

    let changed: YaoLine['changed'];
    if (isMoving && bianRawLines) {
      const ch = bianRawLines[idx];
      changed = {
        yinYang: bianBits[idx],
        stem: ch.stem,
        branch: ch.branch,
        ganZhi: `${ch.stem}${ch.branch}`,
        element: ch.element,
        liuQin: ch.liuQin,
        relationToOriginal: classifyChangedRelation(raw.branch, raw.element, ch.branch, ch.element),
      };
    }

    return {
      position,
      label: formatYaoLabel(position, yinYang),
      yinYang,
      rawValue,
      isMoving,
      isShi: benGua.shiPosition === position,
      isYing: benGua.yingPosition === position,
      stem: raw.stem,
      branch: raw.branch,
      ganZhi: `${raw.stem}${raw.branch}`,
      element: raw.element,
      liuQin: raw.liuQin,
      liuShen: LIU_SHEN_ORDER[(liuShenStart + idx) % 6],
      ...(fuShen ? { fuShen } : {}),
      ...(changed ? { changed } : {}),
      statuses: resolveLineStatuses(raw.branch, raw.element, isMoving, calendar),
    };
  });

  const analysis = buildRuleAnalysis(benGua, bianGua, lines, question, calendar);

  return {
    question,
    method: input.method,
    calendar,
    throws,
    benGua,
    bianGua,
    lines,
    analysis,
  };
}
