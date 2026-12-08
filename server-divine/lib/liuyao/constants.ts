import type {
  HexagramInfo,
  HexagramRank,
  LiuQin,
  LiuShen,
  TrigramKey,
  WuXing,
} from './types';

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

export const BRANCH_ELEMENT: Record<string, WuXing> = {
  子: '水',
  亥: '水',
  寅: '木',
  卯: '木',
  巳: '火',
  午: '火',
  申: '金',
  酉: '金',
  辰: '土',
  戌: '土',
  丑: '土',
  未: '土',
};

/** 地支六冲 */
export const BRANCH_CHONG: Record<string, string> = {
  子: '午', 午: '子',
  丑: '未', 未: '丑',
  寅: '申', 申: '寅',
  卯: '酉', 酉: '卯',
  辰: '戌', 戌: '辰',
  巳: '亥', 亥: '巳',
};

/** 地支六合 */
export const BRANCH_HE: Record<string, string> = {
  子: '丑', 丑: '子',
  寅: '亥', 亥: '寅',
  卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰',
  巳: '申', 申: '巳',
  午: '未', 未: '午',
};

/** 五行相生：A 生 B */
export const ELEMENT_SHENG: Record<WuXing, WuXing> = {
  木: '火',
  火: '土',
  土: '金',
  金: '水',
  水: '木',
};

/** 五行相克：A 克 B */
export const ELEMENT_KE: Record<WuXing, WuXing> = {
  木: '土',
  土: '水',
  水: '火',
  火: '金',
  金: '木',
};

/** 化进神 / 化退神（《增删卜易》：亥子、寅卯、巳午、申酉，以及辰戌丑未进退） */
export const JIN_SHEN_PAIRS = new Set([
  '亥->子', '寅->卯', '巳->午', '申->酉', '丑->辰', '辰->未', '未->戌', '戌->丑',
]);
export const TUI_SHEN_PAIRS = new Set([
  '子->亥', '卯->寅', '午->巳', '酉->申', '辰->丑', '未->辰', '戌->未', '丑->戌',
]);

export const LIU_SHEN_ORDER: LiuShen[] = ['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'];

/** 日干起六神起始索引 */
export const DAY_STEM_LIU_SHEN_START: Record<string, number> = {
  甲: 0, 乙: 0, // 青龙
  丙: 1, 丁: 1, // 朱雀
  戊: 2,        // 勾陈
  己: 3,        // 腾蛇
  庚: 4, 辛: 4, // 白虎
  壬: 5, 癸: 5, // 玄武
};

export interface TrigramDef {
  key: TrigramKey;
  name: string;
  /** 先天八卦数 1..8 */
  number: number;
  element: WuXing;
  /** 自初爻至三爻 [0/1, 0/1, 0/1] */
  bits: [0 | 1, 0 | 1, 0 | 1];
  /** 内卦（下三爻）纳甲：天干 + 三地支 */
  innerStem: string;
  innerBranches: [string, string, string];
  /** 外卦（上三爻）纳甲：天干 + 三地支 */
  outerStem: string;
  outerBranches: [string, string, string];
}

export const TRIGRAMS: Record<TrigramKey, TrigramDef> = {
  qian: {
    key: 'qian',
    name: '乾',
    number: 1,
    element: '金',
    bits: [1, 1, 1],
    innerStem: '甲',
    innerBranches: ['子', '寅', '辰'],
    outerStem: '壬',
    outerBranches: ['午', '申', '戌'],
  },
  dui: {
    key: 'dui',
    name: '兑',
    number: 2,
    element: '金',
    bits: [1, 1, 0],
    innerStem: '丁',
    innerBranches: ['巳', '卯', '丑'],
    outerStem: '丁',
    outerBranches: ['亥', '酉', '未'],
  },
  li: {
    key: 'li',
    name: '离',
    number: 3,
    element: '火',
    bits: [1, 0, 1],
    innerStem: '己',
    innerBranches: ['卯', '丑', '亥'],
    outerStem: '己',
    outerBranches: ['酉', '未', '巳'],
  },
  zhen: {
    key: 'zhen',
    name: '震',
    number: 4,
    element: '木',
    bits: [1, 0, 0],
    innerStem: '庚',
    innerBranches: ['子', '寅', '辰'],
    outerStem: '庚',
    outerBranches: ['午', '申', '戌'],
  },
  xun: {
    key: 'xun',
    name: '巽',
    number: 5,
    element: '木',
    bits: [0, 1, 1],
    innerStem: '辛',
    innerBranches: ['丑', '亥', '酉'],
    outerStem: '辛',
    outerBranches: ['未', '巳', '卯'],
  },
  kan: {
    key: 'kan',
    name: '坎',
    number: 6,
    element: '水',
    bits: [0, 1, 0],
    innerStem: '戊',
    innerBranches: ['寅', '辰', '午'],
    outerStem: '戊',
    outerBranches: ['申', '戌', '子'],
  },
  gen: {
    key: 'gen',
    name: '艮',
    number: 7,
    element: '土',
    bits: [0, 0, 1],
    innerStem: '丙',
    innerBranches: ['辰', '午', '申'],
    outerStem: '丙',
    outerBranches: ['戌', '子', '寅'],
  },
  kun: {
    key: 'kun',
    name: '坤',
    number: 8,
    element: '土',
    bits: [0, 0, 0],
    innerStem: '乙',
    innerBranches: ['未', '巳', '卯'],
    outerStem: '癸',
    outerBranches: ['丑', '亥', '酉'],
  },
};

export const TRIGRAM_BY_NUMBER: Record<number, TrigramDef> = Object.values(TRIGRAMS).reduce(
  (acc, item) => {
    acc[item.number] = item;
    return acc;
  },
  {} as Record<number, TrigramDef>,
);

export const TRIGRAM_BY_BITS: Record<string, TrigramDef> = Object.values(TRIGRAMS).reduce(
  (acc, item) => {
    acc[item.bits.join('')] = item;
    return acc;
  },
  {} as Record<string, TrigramDef>,
);

/** 京房八宫每宫 8 卦顺序名称（本宫、一世、二世、三世、四世、五世、游魂、归魂） */
const PALACE_HEXAGRAM_NAMES: Record<TrigramKey, [string, string, string, string, string, string, string, string]> = {
  qian: ['乾为天', '天风姤', '天山遁', '天地否', '风地观', '山地剥', '火地晋', '火天大有'],
  dui:  ['兑为泽', '泽水困', '泽地萃', '泽山咸', '水山蹇', '地山谦', '雷山小过', '雷泽归妹'],
  li:   ['离为火', '火山旅', '火风鼎', '火水未济', '山水蒙', '风水涣', '天水讼', '天火同人'],
  zhen: ['震为雷', '雷地豫', '雷水解', '雷风恒', '地风升', '水风井', '泽风大过', '泽雷随'],
  xun:  ['巽为风', '风天小畜', '风火家人', '风雷益', '天雷无妄', '火雷噬嗑', '山雷颐', '山风蛊'],
  kan:  ['坎为水', '水泽节', '水雷屯', '水火既济', '泽火革', '雷火丰', '地火明夷', '地水师'],
  gen:  ['艮为山', '山火贲', '山天大畜', '山泽损', '火泽睽', '天泽履', '风泽中孚', '风山渐'],
  kun:  ['坤为地', '地雷复', '地泽临', '地天泰', '雷天大壮', '泽天夬', '水天需', '水地比'],
};

const RANK_ORDER: Array<{ rank: HexagramRank; shi: number; ying: number }> = [
  { rank: '本宫', shi: 6, ying: 3 },
  { rank: '一世', shi: 1, ying: 4 },
  { rank: '二世', shi: 2, ying: 5 },
  { rank: '三世', shi: 3, ying: 6 },
  { rank: '四世', shi: 4, ying: 1 },
  { rank: '五世', shi: 5, ying: 2 },
  { rank: '游魂', shi: 4, ying: 1 },
  { rank: '归魂', shi: 3, ying: 6 },
];

function flipBit(bit: 0 | 1): 0 | 1 {
  return bit === 1 ? 0 : 1;
}

/** 根据京房八宫变爻法直接生成全 64 卦查询表（key 为自初爻至上爻的 6 位串）。 */
function buildHexagramMap(): Record<string, HexagramInfo> {
  const map: Record<string, HexagramInfo> = {};

  (Object.keys(PALACE_HEXAGRAM_NAMES) as TrigramKey[]).forEach((palaceKey) => {
    const trigram = TRIGRAMS[palaceKey];
    const names = PALACE_HEXAGRAM_NAMES[palaceKey];
    const baseBits: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1] = [
      ...trigram.bits,
      ...trigram.bits,
    ];

    const stepBits: Array<[0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1]> = [];
    let curr = [...baseBits] as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
    stepBits.push([...curr]); // 0: 本宫

    for (let i = 0; i < 5; i++) {
      // 1..5 世：逐爻变初至五爻
      curr = [...curr] as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
      curr[i] = flipBit(curr[i]);
      stepBits.push([...curr]);
    }

    // 6: 游魂（五世基础上退变第四爻 index=3）
    const youhun = [...curr] as [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1];
    youhun[3] = flipBit(youhun[3]);
    stepBits.push(youhun);

    // 7: 归魂（游魂基础上内三爻复归本宫下卦）
    const guihun: [0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1, 0 | 1] = [
      baseBits[0],
      baseBits[1],
      baseBits[2],
      youhun[3],
      youhun[4],
      youhun[5],
    ];
    stepBits.push(guihun);

    stepBits.forEach((bits, idx) => {
      const code = bits.join('');
      const lower = TRIGRAM_BY_BITS[bits.slice(0, 3).join('')];
      const upper = TRIGRAM_BY_BITS[bits.slice(3, 6).join('')];
      const { rank, shi, ying } = RANK_ORDER[idx];
      map[code] = {
        code,
        name: names[idx],
        palace: palaceKey,
        palaceName: `${trigram.name}宫`,
        palaceElement: trigram.element,
        rank,
        shiPosition: shi,
        yingPosition: ying,
        upperTrigram: upper.key,
        lowerTrigram: lower.key,
      };
    });
  });

  return map;
}

export const HEXAGRAM_MAP: Record<string, HexagramInfo> = buildHexagramMap();

/** 判定六亲：以本卦所属宫之五行为「我」 */
export function resolveLiuQin(palaceElement: WuXing, yaoElement: WuXing): LiuQin {
  if (yaoElement === palaceElement) return '兄弟';
  if (ELEMENT_SHENG[yaoElement] === palaceElement) return '父母';
  if (ELEMENT_SHENG[palaceElement] === yaoElement) return '子孙';
  if (ELEMENT_KE[yaoElement] === palaceElement) return '官鬼';
  return '妻财';
}

/** 八纯卦名称（供伏神来源标注用） */
export function getPalacePureHexagram(palace: TrigramKey): HexagramInfo {
  const bits = TRIGRAMS[palace].bits;
  return HEXAGRAM_MAP[[...bits, ...bits].join('')];
}

/** 判断六合卦（共八个：天地否、地天泰、泽水困、水泽节、火山旅、山火贲、雷地豫、地雷复） */
export const SIX_HE_HEXAGRAMS = new Set([
  '天地否', '地天泰', '泽水困', '水泽节', '火山旅', '山火贲', '雷地豫', '地雷复',
]);

/** 判断六冲卦（八纯卦 + 天雷无妄 + 雷天大壮，共十个） */
export const SIX_CHONG_HEXAGRAMS = new Set([
  '乾为天', '兑为泽', '离为火', '震为雷', '巽为风', '坎为水', '艮为山', '坤为地',
  '天雷无妄', '雷天大壮',
]);
