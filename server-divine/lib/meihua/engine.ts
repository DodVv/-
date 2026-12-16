import { resolveLunarContext } from '../liuyao/calendar';
import { HEXAGRAM_MAP, TRIGRAM_BY_BITS } from '../liuyao/constants';
import type { LunarDateContext } from '../liuyao/types';
import {
  ELEMENT_TIMING_BRANCHES,
  getMeihuaTrigram,
  resolveQiState,
  resolveSpeedHint,
  resolveTiYongRelation,
  XIANTIAN_TO_KEY,
} from './constants';
import { extractChineseChars, getCharStrokeCount } from './strokes';
import type {
  MeihuaCalculationMeta,
  MeihuaCastInput,
  MeihuaChart,
  MeihuaHexagramView,
  MeihuaRelationStage,
} from './types';

function mod8(n: number): number {
  const r = Math.abs(Math.trunc(n)) % 8;
  return r === 0 ? 8 : r;
}

function mod6(n: number): number {
  const r = Math.abs(Math.trunc(n)) % 6;
  return r === 0 ? 6 : r;
}

function buildHexagramView(lines: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1]): MeihuaHexagramView {
  const code = lines.join('');
  const info = HEXAGRAM_MAP[code];
  const lowerDef = TRIGRAM_BY_BITS[lines.slice(0, 3).join('')];
  const upperDef = TRIGRAM_BY_BITS[lines.slice(3, 6).join('')];
  return {
    code,
    name: info.name,
    palaceName: info.palaceName,
    palaceElement: info.palaceElement,
    upper: getMeihuaTrigram(upperDef.key),
    lower: getMeihuaTrigram(lowerDef.key),
    lines: [...lines] as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1],
  };
}

function resolveNumbers(input: MeihuaCastInput): number[] {
  if (Array.isArray(input.numbers) && input.numbers.length >= 2) {
    const clean = input.numbers
      .slice(0, 3)
      .map((n) => Math.trunc(Number(n)))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (clean.length >= 2) return clean;
  }

  const raw = (input.rawNumberText ?? '').trim();
  if (!raw) {
    throw new RangeError('数字起卦需要输入 2~3 个正整数，或一串 2 位以上的数字');
  }

  // 支持逗号、空格、短横线分隔的多组数字
  const tokens = raw.split(/[\s,，、;；\-/|]+/).filter(Boolean);
  if (tokens.length >= 2) {
    const parsed = tokens
      .slice(0, 3)
      .map((t) => Number.parseInt(t, 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (parsed.length >= 2) return parsed;
  }

  // 单串连续数字：按“天轻地重”（奇位数前少后多）拆为两数
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 2) {
    throw new RangeError('请输入至少 2 位数字或 2 组正整数');
  }
  const splitIdx = Math.floor(digits.length / 2);
  const a = Number.parseInt(digits.slice(0, splitIdx), 10);
  const b = Number.parseInt(digits.slice(splitIdx), 10);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    throw new RangeError('拆分后的数字必须为大于 0 的正整数');
  }
  return [a, b];
}

function computeCalculation(input: MeihuaCastInput, calendar: LunarDateContext): MeihuaCalculationMeta {
  const hourNum = calendar.hourBranchIndex + 1;

  if (input.method === 'time') {
    const yearNum = calendar.yearBranchIndex + 1;
    const monthNum = calendar.lunarMonth;
    const dayNum = calendar.lunarDay;
    const upperRaw = yearNum + monthNum + dayNum;
    const lowerRaw = upperRaw + hourNum;
    const movingRaw = lowerRaw;
    const upperNum = mod8(upperRaw);
    const lowerNum = mod8(lowerRaw);
    const movingLine = mod6(movingRaw);
    return {
      method: 'time',
      formulaSummary: `年支(${yearNum})+农历月(${monthNum})+农历日(${dayNum})=${upperRaw} → 上卦${upperNum}；加时辰(${hourNum})=${lowerRaw} → 下卦${lowerNum}、动第${movingLine}爻`,
      upperRaw,
      lowerRaw,
      movingRaw,
      upperNum,
      lowerNum,
      movingLine,
    };
  }

  if (input.method === 'number') {
    const nums = resolveNumbers(input);
    if (nums.length >= 3) {
      const [a, b, c] = nums;
      const upperNum = mod8(a);
      const lowerNum = mod8(b);
      const movingLine = mod6(c);
      return {
        method: 'number',
        formulaSummary: `三数起卦：${a}÷8余${upperNum}(上卦)，${b}÷8余${lowerNum}(下卦)，${c}÷6余${movingLine}(动爻)`,
        upperRaw: a,
        lowerRaw: b,
        movingRaw: c,
        upperNum,
        lowerNum,
        movingLine,
        numbersUsed: [a, b, c],
      };
    }
    const [a, b] = nums;
    const movingRaw = input.includeHour ? a + b + hourNum : a + b;
    const upperNum = mod8(a);
    const lowerNum = mod8(b);
    const movingLine = mod6(movingRaw);
    const hourNote = input.includeHour ? `+时辰(${hourNum})` : '';
    return {
      method: 'number',
      formulaSummary: `两数起卦：${a}÷8余${upperNum}(上卦)，${b}÷8余${lowerNum}(下卦)，(${a}+${b}${hourNote})=${movingRaw}÷6余${movingLine}(动爻)`,
      upperRaw: a,
      lowerRaw: b,
      movingRaw,
      upperNum,
      lowerNum,
      movingLine,
      numbersUsed: [a, b],
    };
  }

  // method === 'text'：汉字笔画起卦（奇数字天轻地重：前少后多；单字以笔画作上卦、加时辰作下卦）
  const chars = extractChineseChars((input.text ?? '').trim());
  if (chars.length === 0) {
    throw new RangeError('汉字起卦请至少输入 1 个中文汉字（推荐 2~6 字）');
  }
  if (chars.length > 16) {
    throw new RangeError('汉字起卦最多支持 16 个汉字');
  }

  const breakdown = chars.map((char) => {
    const info = getCharStrokeCount(char);
    return { char, strokes: info.strokes, exact: info.exact };
  });

  let upperRaw: number;
  let lowerRaw: number;
  let movingRaw: number;
  let formulaSummary: string;

  if (breakdown.length === 1) {
    const s = breakdown[0].strokes;
    upperRaw = s;
    lowerRaw = s + hourNum;
    movingRaw = s + hourNum;
    const upperNum = mod8(upperRaw);
    const lowerNum = mod8(lowerRaw);
    const movingLine = mod6(movingRaw);
    formulaSummary = `单字「${breakdown[0].char}」(${s}画)作上卦(${upperNum})，加时辰(${hourNum})=${lowerRaw}作下卦(${lowerNum})与动爻(第${movingLine}爻)`;
    return {
      method: 'text',
      formulaSummary,
      upperRaw,
      lowerRaw,
      movingRaw,
      upperNum,
      lowerNum,
      movingLine,
      textBreakdown: breakdown,
    };
  }

  // 多字按“天轻地重”：Math.floor(len / 2) 前少后多（偶数平分）
  const splitIdx = Math.floor(breakdown.length / 2);
  const upperChars = breakdown.slice(0, splitIdx);
  const lowerChars = breakdown.slice(splitIdx);
  upperRaw = upperChars.reduce((acc, item) => acc + item.strokes, 0);
  lowerRaw = lowerChars.reduce((acc, item) => acc + item.strokes, 0);
  movingRaw = upperRaw + lowerRaw;

  const upperNum = mod8(upperRaw);
  const lowerNum = mod8(lowerRaw);
  const movingLine = mod6(movingRaw);
  const upperText = upperChars.map((c) => `${c.char}(${c.strokes})`).join('+');
  const lowerText = lowerChars.map((c) => `${c.char}(${c.strokes})`).join('+');
  formulaSummary = `前${upperChars.length}字[${upperText}]=${upperRaw} → 上卦${upperNum}；后${lowerChars.length}字[${lowerText}]=${lowerRaw} → 下卦${lowerNum}；总画${movingRaw} → 动第${movingLine}爻`;

  return {
    method: 'text',
    formulaSummary,
    upperRaw,
    lowerRaw,
    movingRaw,
    upperNum,
    lowerNum,
    movingLine,
    textBreakdown: breakdown,
  };
}

function buildOverallTrend(stages: MeihuaRelationStage[]): string {
  const ben = stages[0];
  const bian = stages[3];
  const good = new Set(['大吉', '次吉', '小吉']);
  const benGood = good.has(ben.verdict);
  const bianGood = good.has(bian.verdict);

  if (benGood && bianGood) return '起势顺遂、结局向好（全程偏吉）';
  if (!benGood && bianGood) return '先难后易、柳暗花明（先阻后顺）';
  if (benGood && !bianGood) return '先顺后缓、需防后劲不足（见好宜收）';
  return '阻力偏重、宜守成蓄力（暂不宜冒进）';
}

export function castMeihua(input: MeihuaCastInput): MeihuaChart {
  const question = input.question.trim();
  if (!question) {
    throw new RangeError('请先填写您想占问的事项');
  }

  const calendar = resolveLunarContext(input.datetime);
  const calculation = computeCalculation(input, calendar);

  const upperKey = XIANTIAN_TO_KEY[calculation.upperNum];
  const lowerKey = XIANTIAN_TO_KEY[calculation.lowerNum];
  const upperTrigram = getMeihuaTrigram(upperKey);
  const lowerTrigram = getMeihuaTrigram(lowerKey);

  // 六爻自初爻(0)至上爻(5)
  const benLines: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1] = [
    lowerTrigram.bits[0],
    lowerTrigram.bits[1],
    lowerTrigram.bits[2],
    upperTrigram.bits[0],
    upperTrigram.bits[1],
    upperTrigram.bits[2],
  ];
  const benGua = buildHexagramView(benLines);

  // 变卦：动爻阴阳翻转
  const bianLines = [...benLines] as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
  const moveIdx = calculation.movingLine - 1;
  bianLines[moveIdx] = bianLines[moveIdx] === 1 ? 0 : 1;
  const bianGua = buildHexagramView(bianLines);

  // 互卦：下互=2,3,4爻(idx 1,2,3)，上互=3,4,5爻(idx 2,3,4)；乾坤无互，互其变卦
  const isPureQianOrKun = benGua.code === '111111' || benGua.code === '000000';
  const huSource = isPureQianOrKun ? bianLines : benLines;
  const huLines: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1] = [
    huSource[1],
    huSource[2],
    huSource[3],
    huSource[2],
    huSource[3],
    huSource[4],
  ];
  const huGua = buildHexagramView(huLines);

  // 错卦（阴阳全反）与综卦（上下倒置）
  const cuoLines = benLines.map((b) => (b === 1 ? 0 : 1)) as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
  const zongLines = [...benLines].reverse() as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
  const cuoGua = buildHexagramView(cuoLines);
  const zongGua = buildHexagramView(zongLines);

  // 体用判定：动爻在下卦(1..3)则上体下用；动爻在上卦(4..6)则下体上用
  const movingInLower = calculation.movingLine <= 3;
  const tiPosition = movingInLower ? 'upper' : 'lower';
  const yongPosition = movingInLower ? 'lower' : 'upper';
  const tiTrigram = movingInLower ? benGua.upper : benGua.lower;
  const yongTrigram = movingInLower ? benGua.lower : benGua.upper;
  const bianTargetTrigram = movingInLower ? bianGua.lower : bianGua.upper;

  const benRel = resolveTiYongRelation(tiTrigram.element, yongTrigram.element);
  const huLowerRel = resolveTiYongRelation(tiTrigram.element, huGua.lower.element);
  const huUpperRel = resolveTiYongRelation(tiTrigram.element, huGua.upper.element);
  const bianRel = resolveTiYongRelation(tiTrigram.element, bianTargetTrigram.element);

  const stages: MeihuaRelationStage[] = [
    {
      stage: '本卦（现状）',
      targetTrigramName: `${yongTrigram.name}卦`,
      targetElement: yongTrigram.element,
      ...benRel,
    },
    {
      stage: '下互（内因）',
      targetTrigramName: `${huGua.lower.name}卦`,
      targetElement: huGua.lower.element,
      ...huLowerRel,
    },
    {
      stage: '上互（过程）',
      targetTrigramName: `${huGua.upper.name}卦`,
      targetElement: huGua.upper.element,
      ...huUpperRel,
    },
    {
      stage: '变卦（结局）',
      targetTrigramName: `${bianTargetTrigram.name}卦`,
      targetElement: bianTargetTrigram.element,
      ...bianRel,
    },
  ];

  const qi = resolveQiState(calendar.monthBranch, tiTrigram.element);
  const overallTrend = buildOverallTrend(stages);

  // 应期参考：以生体或体卦当旺五行对应的干支日/月，配合用卦动静快慢与本卦先天数和
  const sumNum = calculation.upperNum + calculation.lowerNum;
  const speedHint = resolveSpeedHint(yongTrigram.key);
  const timingHint = `有利窗口可留意${ELEMENT_TIMING_BRANCHES[tiTrigram.element]}，或数字 ${sumNum} 相关节点；${speedHint}。`;

  const highlights: string[] = [
    `${tiPosition === 'upper' ? '上卦为体、下卦为用' : '下卦为体、上卦为用'}：体卦${tiTrigram.name}(${tiTrigram.element})，用卦${yongTrigram.name}(${yongTrigram.element})，第${calculation.movingLine}爻动。`,
    `卦气旺衰：${qi.summary}。`,
    `三段推演：本卦${benRel.relation}（${benRel.verdict}） → 互卦${huLowerRel.relation}/${huUpperRel.relation} → 变卦${bianRel.relation}（${bianRel.verdict}）。`,
  ];
  if (isPureQianOrKun) {
    highlights.push('本卦为纯乾/纯坤，依「乾坤无互，互其变卦」古法取变卦之互卦观察过程。');
  }
  if (input.waiYing && input.waiYing.trim()) {
    highlights.push(`用户记录外应：${input.waiYing.trim()}`);
  }

  return {
    question,
    method: input.method,
    waiYing: input.waiYing?.trim() || undefined,
    calendar,
    calculation,
    movingLine: calculation.movingLine,
    tiPosition,
    yongPosition,
    tiTrigram,
    yongTrigram,
    benGua,
    huGua,
    huFromBian: isPureQianOrKun,
    bianGua,
    cuoGua,
    zongGua,
    analysis: {
      tiQiState: qi.state,
      tiQiSummary: qi.summary,
      stages,
      overallTrend,
      timingHint,
      highlights,
    },
  };
}
