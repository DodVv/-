import { createHash, randomInt, randomUUID } from 'node:crypto';
import { BadRequestError } from '../errors';
import type { LlmClient } from '../services/llm';
import { TAROT_CARD_MAP, TAROT_DECK, TAROT_DISCLAIMER, TAROT_SPREAD_MAP } from './deck';
import type {
  DrawnTarotCard,
  TarotCardDef,
  TarotDrawRequest,
  TarotDrawResponse,
  TarotElement,
  TarotInterpretRequest,
  TarotInterpretResponse,
  TarotOrientation,
} from './types';

function createSeededRng(seed: string): () => number {
  const hash = createHash('sha256').update(seed).digest();
  let state = hash.readUInt32BE(0) || 0x12345678;
  return () => {
    // xorshift32
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

function shuffleCards(cards: TarotCardDef[], rng?: () => number): TarotCardDef[] {
  const arr = cards.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng ? Math.floor(rng() * (i + 1)) : randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickOrientation(allowReversed: boolean, rng?: () => number): TarotOrientation {
  if (!allowReversed) return 'upright';
  const roll = rng ? rng() : randomInt(0, 100) / 100;
  return roll < 0.35 ? 'reversed' : 'upright';
}

export function drawTarotSpread(req: TarotDrawRequest): TarotDrawResponse {
  const spread = TAROT_SPREAD_MAP[req.spreadId];
  if (!spread) {
    throw new BadRequestError('INVALID_SPREAD', `未知的牌阵类型：${String(req.spreadId)}`);
  }

  const allowReversed = req.allowReversed !== false;
  const majorOnly = req.majorOnly === true;
  const pool = majorOnly ? TAROT_DECK.filter((c) => c.arcana === 'major') : TAROT_DECK.slice();
  const rng = req.seed?.trim() ? createSeededRng(req.seed.trim()) : undefined;
  const shuffled = shuffleCards(pool, rng);

  const drawn: DrawnTarotCard[] = spread.positions.map((pos, idx) => ({
    positionIndex: pos.index,
    positionTitle: pos.title,
    positionMeaning: pos.meaning,
    orientation: pickOrientation(allowReversed, rng),
    card: shuffled[idx],
  }));

  const elementCounts: Record<TarotElement, number> = { 风: 0, 火: 0, 水: 0, 土: 0 };
  let majorCount = 0;
  let reversedCount = 0;
  for (const item of drawn) {
    elementCounts[item.card.element] += 1;
    if (item.card.arcana === 'major') majorCount += 1;
    if (item.orientation === 'reversed') reversedCount += 1;
  }

  const dominantElement = (Object.entries(elementCounts) as Array<[TarotElement, number]>)
    .sort((a, b) => b[1] - a[1])[0][0];

  return {
    readingId: randomUUID(),
    spread,
    question: req.question?.trim() || '近期综合指引与行动提醒',
    allowReversed,
    majorOnly,
    drawnAt: new Date().toISOString(),
    cards: drawn,
    summary: {
      majorCount,
      reversedCount,
      dominantElement,
      elementCounts,
    },
  };
}

function buildRuleTarotText(
  spreadName: string,
  question: string,
  resolved: DrawnTarotCard[],
): string {
  const lines: string[] = [
    `【${spreadName} · 牌面速览】`,
    `所问事项：${question}`,
    '',
  ];

  for (const item of resolved) {
    const orientLabel = item.orientation === 'reversed' ? '逆位' : '正位';
    const kw = item.orientation === 'reversed'
      ? item.card.reversedKeywords.join('、')
      : item.card.uprightKeywords.join('、');
    const meaning = item.orientation === 'reversed'
      ? item.card.reversedMeaning
      : item.card.uprightMeaning;
    lines.push(`${item.positionIndex + 1}. ${item.positionTitle}：${item.card.nameZh}（${item.card.nameEn} · ${orientLabel}）`);
    lines.push(`   关键词：${kw}｜解读：${meaning}`);
  }

  lines.push('');
  lines.push('【综合提醒】');
  lines.push('牌面意象重在映照你当下的注意力与潜在盲点，建议结合现实条件拆分出一项本周可验证的小步行动。');
  return lines.join('\n');
}

export async function interpretTarot(
  req: TarotInterpretRequest,
  deps: { llm: LlmClient },
): Promise<TarotInterpretResponse> {
  const spread = TAROT_SPREAD_MAP[req.spreadId];
  if (!spread) {
    throw new BadRequestError('INVALID_SPREAD', `未知的牌阵类型：${String(req.spreadId)}`);
  }
  if (!Array.isArray(req.cards) || req.cards.length === 0) {
    throw new BadRequestError('EMPTY_CARDS', '请至少提供一张已抽取的塔罗牌');
  }

  const resolved: DrawnTarotCard[] = req.cards.map((item, idx) => {
    const card = TAROT_CARD_MAP[item.cardId];
    if (!card) {
      throw new BadRequestError('INVALID_CARD_ID', `未知的塔罗牌编号：${item.cardId}`);
    }
    const pos = spread.positions[item.positionIndex ?? idx] ?? {
      index: idx,
      title: item.positionTitle || `第 ${idx + 1} 张牌`,
      meaning: '补充参考位',
    };
    return {
      positionIndex: pos.index,
      positionTitle: item.positionTitle || pos.title,
      positionMeaning: pos.meaning,
      orientation: item.orientation === 'reversed' ? 'reversed' : 'upright',
      card,
    };
  });

  const question = req.question?.trim() || '近期综合指引与行动提醒';

  if (deps.llm.mode === 'mock') {
    return {
      spreadId: spread.id,
      spreadName: spread.name,
      question,
      model: 'mock',
      fallback: true,
      text: buildRuleTarotText(spread.name, question, resolved),
      disclaimer: TAROT_DISCLAIMER,
    };
  }

  const cardLines = resolved.map((item) => {
    const orient = item.orientation === 'reversed' ? '逆位' : '正位';
    const kw = (item.orientation === 'reversed' ? item.card.reversedKeywords : item.card.uprightKeywords).join('、');
    return `- 位置「${item.positionTitle}」（${item.positionMeaning}）：${item.card.nameZh}（${item.card.nameEn}，${item.card.suitZh}/${item.card.element}元素，${orient}；关键词：${kw}）`;
  });

  const systemPrompt = [
    '你是一位说话温和、清醒、接地气的塔罗解读师，擅长把抽到的牌面翻译成普通人一听就懂的日常大白话。',
    '请严格围绕已抽出的牌阵位置、牌名与正逆位展开解读，并遵守以下规范：',
    '1. 去 AI 味、说人话：',
    '   - 像一位细腻靠谱的朋友面对面聊天，多用短句和生活场景，不要端架子、不说教、不灌鸡汤。',
    '   - 严禁使用「综上所述」「总而言之」「值得注意的是」「宇宙在提醒你」「内在能量场」「高我指引」「延迟满足的丰盛」等 AI 套话或生硬翻译腔。',
    '   - 提到牌名、元素或「逆位」时，立刻用日常人话解释它代表什么处境或心态（例如把「逆位」说成“卡住了/用力过猛/还没想通”），不要堆砌神秘学术语。',
    '2. 统一清爽的纯文本格式（严禁输出 ###、**加粗**、--- 分隔线或多余表情符号）：',
    '   【整体直觉】用 2–3 句短话直接点出这组牌最核心的信号（70 字以内）。',
    '   【逐张牌怎么看】按牌位用 1. 2. 3. 编号，每张牌用 2 句大白话讲清画面对应的现实处境，紧扣用户问的事。',
    '   【眼下可以做的事】给 2–3 条本周就能落地的小建议（具体到动作，不写“保持好心态”这类空话）。',
    '   总字数控制在 300–520 字。',
    '3. 合规与真实：不编造未抽出的牌；严禁医疗诊断、投资收益承诺，禁用「必然」「一定」「保证」「绝对」等宿命论词汇。',
  ].join('\n');

  const userPrompt = [
    `牌阵：${spread.name}（${spread.description}）`,
    `用户问题：${question}`,
    '抽牌结果：',
    ...cardLines,
  ].join('\n');

  try {
    const completion = await deps.llm.complete(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { maxTokens: 900, temperature: 0.7 },
    );

    return {
      spreadId: spread.id,
      spreadName: spread.name,
      question,
      model: completion.model,
      fallback: false,
      text: completion.text.trim(),
      disclaimer: TAROT_DISCLAIMER,
    };
  } catch {
    return {
      spreadId: spread.id,
      spreadName: spread.name,
      question,
      model: deps.llm.model,
      fallback: true,
      text: buildRuleTarotText(spread.name, question, resolved),
      disclaimer: TAROT_DISCLAIMER,
    };
  }
}
