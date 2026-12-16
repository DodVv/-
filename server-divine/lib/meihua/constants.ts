import { ELEMENT_KE, ELEMENT_SHENG, TRIGRAMS } from '../liuyao/constants';
import type { TrigramKey, WuXing } from '../liuyao/types';
import type { MeihuaTrigramView, QiState, TiYongRelation } from './types';

interface TrigramExtra {
  symbol: string;
  nature: string;
  direction: string;
  colors: string;
  traits: string;
  people: string;
  body: string;
  objects: string;
}

const TRIGRAM_EXTRA: Record<TrigramKey, TrigramExtra> = {
  qian: {
    symbol: '☰',
    nature: '天',
    direction: '西北',
    colors: '白、金、玄',
    traits: '刚健、主导、权威、圆满、果断',
    people: '父亲、领导、长辈、决策者',
    body: '头、骨、肺、大肠',
    objects: '金属、钟表、贵重物、高楼、证件',
  },
  dui: {
    symbol: '☱',
    nature: '泽',
    direction: '正西',
    colors: '白、银',
    traits: '喜悦、沟通、口舌、缺损、聚会',
    people: '少女、发言人、朋友、客服',
    body: '口、舌、齿、咽喉',
    objects: '茶具、餐具、乐器、金属小件、缺口物',
  },
  li: {
    symbol: '☲',
    nature: '火',
    direction: '正南',
    colors: '红、紫、赤',
    traits: '光明、显眼、文书、热情、外实内虚',
    people: '中女、学者、设计师、文艺者',
    body: '眼、心、血液、面部',
    objects: '电子屏、灯具、书画、合同、红紫色物',
  },
  zhen: {
    symbol: '☳',
    nature: '雷',
    direction: '正东',
    colors: '青、绿、碧',
    traits: '变动、启动、突发、声响、雷厉风行',
    people: '长男、青年、行动派、司机',
    body: '足、肝、神经、毛发',
    objects: '车辆、木器、音响、运动器材、绿植',
  },
  xun: {
    symbol: '☴',
    nature: '风',
    direction: '东南',
    colors: '青、绿、洁白',
    traits: '渗透、犹豫、传播、商贸、柔顺',
    people: '长女、文人、商贩、中间人',
    body: '股、胆、气管、神经',
    objects: '信件、绳带、网络消息、花草、门窗',
  },
  kan: {
    symbol: '☵',
    nature: '水',
    direction: '正北',
    colors: '黑、深蓝',
    traits: '坎坷、隐伏、智慧、流动、思虑',
    people: '中男、技术员、漂泊者、幕后人',
    body: '耳、肾、血液、泌尿系统',
    objects: '饮品、水源、冷器、交通流体、深色物',
  },
  gen: {
    symbol: '☶',
    nature: '山',
    direction: '东北',
    colors: '黄、棕、褐',
    traits: '静止、阻隔、稳重、节点、守成',
    people: '少男、晚辈、守门人、稳健者',
    body: '手、指、鼻、背、关节',
    objects: '山石、墙壁、门户、柜子、房产、边界',
  },
  kun: {
    symbol: '☷',
    nature: '地',
    direction: '西南',
    colors: '黄、黑、土色',
    traits: '包容、承载、务实、顺从、大众',
    people: '母亲、长辈女性、团队、群众',
    body: '腹、脾胃、肌肉',
    objects: '布帛、容器、箱包、农产、平地、日用品',
  },
};

export const XIANTIAN_TO_KEY: Record<number, TrigramKey> = {
  1: 'qian',
  2: 'dui',
  3: 'li',
  4: 'zhen',
  5: 'xun',
  6: 'kan',
  7: 'gen',
  8: 'kun',
};

export function getMeihuaTrigram(key: TrigramKey): MeihuaTrigramView {
  const base = TRIGRAMS[key];
  const extra = TRIGRAM_EXTRA[key];
  return {
    key: base.key,
    name: base.name,
    symbol: extra.symbol,
    number: base.number,
    element: base.element,
    nature: extra.nature,
    direction: extra.direction,
    colors: extra.colors,
    traits: extra.traits,
    people: extra.people,
    body: extra.body,
    objects: extra.objects,
    bits: [...base.bits] as [0 | 1, 0 | 1, 0 | 1],
  };
}

/** 判定用/互/变卦五行对体卦五行的生克关系 */
export function resolveTiYongRelation(tiElement: WuXing, targetElement: WuXing): {
  relation: TiYongRelation;
  verdict: '大吉' | '次吉' | '小吉' | '小凶' | '凶';
  summary: string;
} {
  if (tiElement === targetElement) {
    return {
      relation: '体用比和',
      verdict: '次吉',
      summary: `${targetElement}与体卦${tiElement}同气比和，步调一致，平稳顺遂`,
    };
  }
  if (ELEMENT_SHENG[targetElement] === tiElement) {
    return {
      relation: '用生体',
      verdict: '大吉',
      summary: `${targetElement}生体卦${tiElement}，得外力或贵人托举，顺水推舟`,
    };
  }
  if (ELEMENT_KE[tiElement] === targetElement) {
    return {
      relation: '体克用',
      verdict: '小吉',
      summary: `体卦${tiElement}克${targetElement}，主动权在己，可成但需费些心力`,
    };
  }
  if (ELEMENT_SHENG[tiElement] === targetElement) {
    return {
      relation: '体生用',
      verdict: '小凶',
      summary: `体卦${tiElement}生${targetElement}，自身付出或精力消耗较多，宜量力而行`,
    };
  }
  return {
    relation: '用克体',
    verdict: '凶',
    summary: `${targetElement}克体卦${tiElement}，外部阻力或压力偏大，宜先守后动`,
  };
}

/**
 * 依据起卦时的节气月建地支，计算体卦五行的「旺相休囚死」状态。
 * - 春（寅卯）：木旺火相水休金囚土死
 * - 夏（巳午）：火旺土相木休水囚金死
 * - 秋（申酉）：金旺水相土休火囚木死
 * - 冬（亥子）：水旺木相金休土囚火死
 * - 四季末（辰戌丑未）：土旺金相火休木囚水死
 */
const SEASON_QI_TABLE: Record<WuXing, Record<WuXing, QiState>> = {
  木: { 木: '旺', 火: '相', 水: '休', 金: '囚', 土: '死' },
  火: { 火: '旺', 土: '相', 木: '休', 水: '囚', 金: '死' },
  金: { 金: '旺', 水: '相', 土: '休', 火: '囚', 木: '死' },
  水: { 水: '旺', 木: '相', 金: '休', 土: '囚', 火: '死' },
  土: { 土: '旺', 金: '相', 火: '休', 木: '囚', 水: '死' },
};

const BRANCH_TO_SEASON_ELEMENT: Record<string, WuXing> = {
  寅: '木', 卯: '木',
  巳: '火', 午: '火',
  申: '金', 酉: '金',
  亥: '水', 子: '水',
  辰: '土', 戌: '土', 丑: '土', 未: '土',
};

export function resolveQiState(monthBranch: string, tiElement: WuXing): {
  state: QiState;
  summary: string;
} {
  const seasonEl = BRANCH_TO_SEASON_ELEMENT[monthBranch] ?? '土';
  const state = SEASON_QI_TABLE[seasonEl][tiElement];
  const descMap: Record<QiState, string> = {
    旺: `${monthBranch}月当令，体卦${tiElement}处于「旺」态，底气充足、抗压能力强`,
    相: `${monthBranch}月得生，体卦${tiElement}处于「相」态，势头向上、易得助力`,
    休: `${monthBranch}月退气，体卦${tiElement}处于「休」态，宜稳扎稳打、不宜冒进`,
    囚: `${monthBranch}月受制，体卦${tiElement}处于「囚」态，外部掣肘较多、需借力破局`,
    死: `${monthBranch}月休囚至极，体卦${tiElement}处于「死」态，宜守成蓄力、避开硬碰硬`,
  };
  return { state, summary: descMap[state] };
}

export const ELEMENT_TIMING_BRANCHES: Record<WuXing, string> = {
  木: '寅、卯日/月',
  火: '巳、午日/月',
  土: '辰、戌、丑、未日/月',
  金: '申、酉日/月',
  水: '亥、子日/月',
};

export function resolveSpeedHint(yongKey: TrigramKey): string {
  if (yongKey === 'zhen' || yongKey === 'li' || yongKey === 'dui') {
    return '用卦偏动/显（震离兑），节奏较快，近期易见眉目';
  }
  if (yongKey === 'gen' || yongKey === 'kun' || yongKey === 'kan') {
    return '用卦偏静/深（艮坤坎），节奏偏缓，需多留一点酝酿时间';
  }
  return '用卦居中调和（乾巽），节奏视行动推进而定';
}
