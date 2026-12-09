import type { TarotCardDef, TarotElement, TarotSpreadDef, TarotSpreadId, TarotSuit } from './types';

export const TAROT_DISCLAIMER =
  '塔罗牌占卜仅作象征思考、自我觉察与传统文化娱乐参考，不构成医疗、法律、投资或人生重大决策的唯一依据。';

export const TAROT_SPREADS: readonly TarotSpreadDef[] = [
  {
    id: 'single',
    name: '单牌指引',
    cardCount: 1,
    description: '抽取 1 张牌，快速聚焦当下最核心的提醒或今日能量主题。',
    positions: [
      { index: 0, title: '核心指引', meaning: '当下最需要留意的主题与行动基调' },
    ],
  },
  {
    id: 'three-time',
    name: '圣三角 · 时间流',
    cardCount: 3,
    description: '经典三牌阵，梳理事件从起因、现状到近期趋势的演变脉络。',
    positions: [
      { index: 0, title: '过去起因', meaning: '促成当前局面的背景与伏笔' },
      { index: 1, title: '当下处境', meaning: '目前正面对的核心状态与能量' },
      { index: 2, title: '近期趋势', meaning: '沿当前节奏发展最可能出现的走向' },
    ],
  },
  {
    id: 'three-mind',
    name: '现状拆解三牌',
    cardCount: 3,
    description: '面向现实问题的结构化三牌阵，拆解现状、阻力与破局建议。',
    positions: [
      { index: 0, title: '现状核心', meaning: '问题当前最真实的切面' },
      { index: 1, title: '潜在阻碍', meaning: '容易忽略的盲点或阻力来源' },
      { index: 2, title: '行动建议', meaning: '现阶段最值得优先采取的应对姿态' },
    ],
  },
  {
    id: 'choice',
    name: '二选一抉择阵',
    cardCount: 5,
    description: '对比两个备选方向的过程体验与阶段结果，辅助理性权衡。',
    positions: [
      { index: 0, title: '当前心态', meaning: '你在本次抉择中的真实立足点' },
      { index: 1, title: '方案A · 过程', meaning: '选择方案 A 期间的主要体验与考验' },
      { index: 2, title: '方案A · 趋势', meaning: '选择方案 A 的阶段性结果倾向' },
      { index: 3, title: '方案B · 过程', meaning: '选择方案 B 期间的主要体验与考验' },
      { index: 4, title: '方案B · 趋势', meaning: '选择方案 B 的阶段性结果倾向' },
    ],
  },
  {
    id: 'five-core',
    name: '综合五牌阵',
    cardCount: 5,
    description: '兼顾内外因素的五牌结构，适合事业、学业或重要关系全景观察。',
    positions: [
      { index: 0, title: '核心主题', meaning: '整件事的中心议题' },
      { index: 1, title: '内在诉求', meaning: '自己内心真正看重的部分' },
      { index: 2, title: '外部环境', meaning: '他人态度或客观条件带来的影响' },
      { index: 3, title: '关键阻力', meaning: '需要跨过的卡点或风险提醒' },
      { index: 4, title: '建议与走向', meaning: '整合内外后的可行方向与阶段趋势' },
    ],
  },
];

export const TAROT_SPREAD_MAP: Record<TarotSpreadId, TarotSpreadDef> = TAROT_SPREADS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<TarotSpreadId, TarotSpreadDef>,
);

const MAJOR_ARCANA_RAW: Array<[number, string, string, string, TarotElement, string[], string[], string, string]> = [
  [0, '0', '愚者', 'The Fool', '风', ['新起点', '勇气', '自由'], ['草率', '犹豫', '忽视风险'], '轻装出发，保持开放心态迎接未知机会。', '行动前需补足基本功课，避免一时冲动。'],
  [1, 'I', '魔术师', 'The Magician', '风', ['主动创造', '资源整合', '表达力'], ['分散精力', '空谈', '信心不足'], '手头已有足够条件，重在把想法转化为具体行动。', '需警惕眼高手低或计划过于零散。'],
  [2, 'II', '女祭司', 'The High Priestess', '水', ['直觉', '静观', '内在洞察'], ['信息不全', '压抑感受', '过度猜疑'], '暂时不必急于表态，先冷静观察与倾听直觉。', '可能有隐性信息尚未浮现，宜放慢判断。'],
  [3, 'III', '皇后', 'The Empress', '土', ['丰盛', '滋养', '创造力'], ['过度付出', '停滞', '忽略自我'], '处在温和生长与收获期，适合打磨作品与照顾身心。', '别把精力全耗在迎合他人，先恢复自身节奏。'],
  [4, 'IV', '皇帝', 'The Emperor', '火', ['秩序', '担当', '结构化'], ['固执', '控制欲', '缺乏弹性'], '建立清晰规则与边界，用稳健执行掌控局面。', '过于强硬或死板反而增加摩擦，需留出协商空间。'],
  [5, 'V', '教皇', 'The Hierophant', '土', ['传统经验', '师承', '共识'], ['墨守成规', '另辟蹊径', '质疑权威'], '借助成熟方法、前辈经验或规范流程更省力。', '旧规则已不完全适配，可温和尝试新做法。'],
  [6, 'VI', '恋人', 'The Lovers', '风', ['选择', '契合', '价值对齐'], ['摇摆', '价值冲突', '逃避决定'], '面临重要抉择或合作，核心在于遵从内心真正认可的价值。', '先理清彼此期待与底线，再做承诺。'],
  [7, 'VII', '战车', 'The Chariot', '水', ['推进', '自律', '克服阻力'], ['失焦', '急躁', '方向拉扯'], '明确目标后集中火力推进，自律将带来明显突破。', '方向未统一前切忌硬冲，先稳住缰绳。'],
  [8, 'VIII', '力量', 'Strength', '火', ['柔韧', '定力', '耐心驾驭'], ['自我怀疑', '情绪耗竭', '急于求成'], '以温和而坚定的耐心化解难题，比硬碰硬更有效。', '近期精力偏耗，先安抚情绪再处理硬骨头。'],
  [9, 'IX', '隐士', 'The Hermit', '土', ['独处沉淀', '复盘', '独立思考'], ['孤立', '过度封闭', '逃避沟通'], '适合暂时抽离喧嚣，通过复盘与独立研究找到答案。', '独立思考之余，别拒绝真正善意的外部支持。'],
  [10, 'X', '命运之轮', 'Wheel of Fortune', '火', ['转折', '周期变化', '顺势'], ['反复', '抗拒变化', '时机未熟'], '外部周期正在切换，顺势调整比死守旧局更有利。', '短期起伏属正常周期，守住核心基本盘即可。'],
  [11, 'XI', '正义', 'Justice', '风', ['客观衡量', '权责对等', '公正'], ['偏颇', '逃避责任', '标准模糊'], '回归事实与契约，用公平透明的标准做决定。', '复核细节与条款，避免情绪化评判。'],
  [12, 'XII', '倒吊人', 'The Hanged Man', '水', ['换位思考', '暂停', '以退为进'], ['无效拖延', '委屈消耗', '执念'], '主动放缓脚步、换个角度审视，反而能看到新解法。', '若只是被动内耗而无收获，应及时止损调整。'],
  [13, 'XIII', '死神', 'Death', '水', ['阶段结束', '断舍离', '蜕变'], ['恋旧', '拖延告别', '害怕改变'], '旧阶段自然落幕，果断清理冗余才能腾出新生空间。', '明知已失效的模式不宜继续硬撑。'],
  [14, 'XIV', '节制', 'Temperance', '火', ['平衡', '调和', '循序渐进'], ['失衡', '极端', '缺乏耐心'], '把不同需求调和到可持续的节奏中，稳步融合见效最好。', '检查作息、投入或期望是否用力过猛。'],
  [15, 'XV', '恶魔', 'The Devil', '土', ['欲望执念', '捆绑', '现实诱惑'], ['松绑', '警醒', '重掌主动'], '留意是否被焦虑、习惯或短期诱惑牵着走。', '正在看清束缚所在，是有意识挣脱的契机。'],
  [16, 'XVI', '高塔', 'The Tower', '火', ['突发变动', '打破假象', '重构'], ['延迟爆发', '勉强维持', '震荡减缓'], '原本不稳的结构被直接揭开，虽然突兀但利于彻底重建。', '与其被动等变化，不如提前主动修补隐患。'],
  [17, 'XVII', '星星', 'The Star', '风', ['希望', '疗愈', '清晰愿景'], ['信心低落', '疲惫', '忽略远景'], '经历波动后迎来清朗修复期，保持长远信心稳步前行。', '别因一时进度慢就否定方向，先恢复元气。'],
  [18, 'XVIII', '月亮', 'The Moon', '水', ['潜意识', '迷雾', '敏感'], ['迷雾散去', '真相浮现', '减少内耗'], '当前存在信息盲区与主观放大，先核实事实再下结论。', '困扰你的不确定感正逐步明朗。'],
  [19, 'XIX', '太阳', 'The Sun', '火', ['明朗', '活力', '坦诚收获'], ['暂时遮蔽', '过度乐观', '精力透支'], '局势趋于清晰积极，大方展示成果与诚意易得正向反馈。', '大方向不差，注意别因自信而漏掉执行细节。'],
  [20, 'XX', '审判', 'Judgement', '火', ['觉醒', '阶段总结', '召唤'], ['自我苛责', '犹豫不决', '错过信号'], '迎来重要的复盘与升级节点，适合回应内心真正召唤。', '放下过度自责，从过往经验中提炼教训即可。'],
  [21, 'XXI', '世界', 'The World', '土', ['圆满收官', '整合', '新阶段'], ['临门一脚', '收尾未尽', '留有遗憾'], '一个重要周期接近完整达成，做好总结即可迈向更高阶。', '距离完成只差最后几步，补齐收尾动作勿虎头蛇尾。'],
];

interface SuitMeta {
  suit: Exclude<TarotSuit, 'major'>;
  suitZh: string;
  suitEn: string;
  element: TarotElement;
  domain: string;
}

const SUITS: readonly SuitMeta[] = [
  { suit: 'wands', suitZh: '权杖', suitEn: 'Wands', element: '火', domain: '行动、热情与推进力' },
  { suit: 'cups', suitZh: '圣杯', suitEn: 'Cups', element: '水', domain: '情感、关系与内心体验' },
  { suit: 'swords', suitZh: '宝剑', suitEn: 'Swords', element: '风', domain: '思维、沟通与决断力' },
  { suit: 'pentacles', suitZh: '星币', suitEn: 'Pentacles', element: '土', domain: '现实资源、成果与务实积累' },
];

interface RankMeta {
  num: number;
  code: string;
  zh: string;
  en: string;
  upKw: string[];
  revKw: string[];
  upTpl: (domain: string) => string;
  revTpl: (domain: string) => string;
}

const RANKS: readonly RankMeta[] = [
  {
    num: 1, code: 'A', zh: '王牌', en: 'Ace',
    upKw: ['新契机', '纯粹起势'], revKw: ['蓄势未发', '延迟启动'],
    upTpl: (d) => `在「${d}」层面迎来新鲜起点与纯净动能，适合果断迈出第一步。`,
    revTpl: (d) => `在「${d}」方面已有萌芽但时机或准备尚欠火候，宜先夯实前提。`,
  },
  {
    num: 2, code: '2', zh: '二', en: 'Two',
    upKw: ['权衡', '规划协作'], revKw: ['犹豫拉扯', '沟通失调'],
    upTpl: (d) => `围绕「${d}」进行双向权衡与初步布局，保持视野开阔。`,
    revTpl: (d) => `在「${d}」上容易陷入两难或迟疑，建议设定明确取舍标准。`,
  },
  {
    num: 3, code: '3', zh: '三', en: 'Three',
    upKw: ['拓展', '初步成果'], revKw: ['进度放缓', '协同摩擦'],
    upTpl: (d) => `前期投入在「${d}」开始显露成效，适合扩大协同或进一步展开。`,
    revTpl: (d) => `推进「${d}」时遇到轻微阻滞或配合落差，需及时对齐预期。`,
  },
  {
    num: 4, code: '4', zh: '四', en: 'Four',
    upKw: ['稳定', '阶段休整'], revKw: ['守成僵化', '不安分'],
    upTpl: (d) => `「${d}」进入相对稳固的平台期，适合巩固基础并稍作休整。`,
    revTpl: (d) => `过度安于现状或内心对现有稳态产生倦怠，需要适度微调。`,
  },
  {
    num: 5, code: '5', zh: '五', en: 'Five',
    upKw: ['磨合考验', '竞争张力'], revKw: ['冲突缓和', '走出低谷'],
    upTpl: (d) => `在「${d}」面临阶段性磨合或竞争压力，关键是不被情绪带偏。`,
    revTpl: (d) => `原先在「${d}」上的紧张感正在消退，迎来喘息与修复机会。`,
  },
  {
    num: 6, code: '6', zh: '六', en: 'Six',
    upKw: ['顺畅反馈', '阶段认可'], revKw: ['期待落差', '短暂受挫'],
    upTpl: (d) => `在「${d}」方面获得正向回应或阶段进展，信心有所回升。`,
    revTpl: (d) => `外界反馈暂不如预期热烈，重在回到自身节奏而非盲目迎合。`,
  },
  {
    num: 7, code: '7', zh: '七', en: 'Seven',
    upKw: ['坚持评估', '守住阵地'], revKw: ['分心疲惫', '策略需换'],
    upTpl: (d) => `围绕「${d}」需要定力与审慎评估，稳住立场就能化险为夷。`,
    revTpl: (d) => `若在「${d}」上感觉事倍功半，应及时复盘方法而非硬扛。`,
  },
  {
    num: 8, code: '8', zh: '八', en: 'Eight',
    upKw: ['专注加速', '深耕推进'], revKw: ['急躁返工', '瓶颈卡顿'],
    upTpl: (d) => `「${d}」进入高效率推进或精进阶段，专注投入会有清晰产出。`,
    revTpl: (d) => `节奏过急或陷入重复打转，宜放慢半拍检查关键环节。`,
  },
  {
    num: 9, code: '9', zh: '九', en: 'Nine',
    upKw: ['临近收获', '独立韧性'], revKw: ['过度紧绷', '防备心重'],
    upTpl: (d) => `在「${d}」已积累可观底气，保持韧性即可迈向成熟收成。`,
    revTpl: (d) => `临近目标时容易焦虑紧绷，适当放松与求助会走得更稳。`,
  },
  {
    num: 10, code: '10', zh: '十', en: 'Ten',
    upKw: ['阶段完满', '负荷检验'], revKw: ['卸下重担', '结构重构'],
    upTpl: (d) => `「${d}」走到完整周期的顶点，既见成果也提醒合理分配承压。`,
    revTpl: (d) => `适合清理过重负担或结束消耗型投入，为下阶段轻装留白。`,
  },
  {
    num: 11, code: 'P', zh: '侍从', en: 'Page',
    upKw: ['学习探索', '新消息'], revKw: ['经验不足', '三分钟热度'],
    upTpl: (d) => `以好奇与学习姿态切入「${d}」，可能收到启发性的新资讯。`,
    revTpl: (d) => `在「${d}」上尚处摸索期，避免只停留在想象而不落地验证。`,
  },
  {
    num: 12, code: 'Kn', zh: '骑士', en: 'Knight',
    upKw: ['果敢推进', '直奔主题'], revKw: ['冲动偏急', '续航不足'],
    upTpl: (d) => `在「${d}」展现鲜明行动力与推进魄力，适合主动打开局面。`,
    revTpl: (d) => `推进速度过快易忽略细节，兼顾耐心与稳健更易成事。`,
  },
  {
    num: 13, code: 'Q', zh: '王后', en: 'Queen',
    upKw: ['成熟包容', '内在掌控'], revKw: ['情绪敏感', '界限模糊'],
    upTpl: (d) => `在「${d}」兼具敏锐度与从容气场，擅长以柔性智慧凝聚力量。`,
    revTpl: (d) => `需留意在「${d}」中过度消耗自身能量，先守好内在边界。`,
  },
  {
    num: 14, code: 'K', zh: '国王', en: 'King',
    upKw: ['统筹驾驭', '成熟定策'], revKw: ['固执强势', '权威压力'],
    upTpl: (d) => `在「${d}」具备全局视野与担当，适合拍板统筹与长期布局。`,
    revTpl: (d) => `警惕在「${d}」中过于强调掌控而忽略灵活协作。`,
  },
];

function buildDeck(): TarotCardDef[] {
  const deck: TarotCardDef[] = [];

  for (const [num, code, nameZh, nameEn, element, upKw, revKw, upMeaning, revMeaning] of MAJOR_ARCANA_RAW) {
    deck.push({
      id: `major-${String(num).padStart(2, '0')}`,
      number: num,
      code,
      nameZh,
      nameEn,
      arcana: 'major',
      suit: 'major',
      suitZh: '大阿卡纳',
      element,
      uprightKeywords: upKw,
      reversedKeywords: revKw,
      uprightMeaning: upMeaning,
      reversedMeaning: revMeaning,
    });
  }

  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({
        id: `${s.suit}-${String(r.num).padStart(2, '0')}`,
        number: r.num,
        code: r.code,
        nameZh: `${s.suitZh}${r.zh}`,
        nameEn: `${r.en} of ${s.suitEn}`,
        arcana: 'minor',
        suit: s.suit,
        suitZh: s.suitZh,
        element: s.element,
        uprightKeywords: r.upKw,
        reversedKeywords: r.revKw,
        uprightMeaning: r.upTpl(s.domain),
        reversedMeaning: r.revTpl(s.domain),
      });
    }
  }

  return deck;
}

export const TAROT_DECK: readonly TarotCardDef[] = buildDeck();

export const TAROT_CARD_MAP: Record<string, TarotCardDef> = TAROT_DECK.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<string, TarotCardDef>,
);
