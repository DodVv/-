/** 塔罗牌占卜接口回归：/api/tarot/spreads, /api/tarot/draw, /api/tarot/interpret */
import assert from 'node:assert/strict';
import { TAROT_DECK } from '../../src/tarot/deck';
import { makeTestApp } from '../helpers';

const { app } = makeTestApp();

// ── 1. 牌库完整性（标准 78 张：22 大阿卡纳 + 56 小阿卡纳）──
{
  assert.equal(TAROT_DECK.length, 78);
  const ids = new Set(TAROT_DECK.map((c) => c.id));
  assert.equal(ids.size, 78, '所有 78 张牌 ID 必须唯一');
  assert.equal(TAROT_DECK.filter((c) => c.arcana === 'major').length, 22);
  assert.equal(TAROT_DECK.filter((c) => c.arcana === 'minor').length, 56);
}

// ── 2. GET /api/tarot/spreads ──
{
  const res = await app.inject({ method: 'GET', url: '/api/tarot/spreads' });
  assert.equal(res.statusCode, 200);
  const body = res.json();
  assert.equal(body.deckSize, 78);
  assert.ok(Array.isArray(body.spreads) && body.spreads.length >= 5);
}

// ── 3. POST /api/tarot/draw（无重复抽牌 + 固定种子可复现 + majorOnly/allowReversed）──
let drawnCards: Array<{ cardId: string; orientation: 'upright' | 'reversed'; positionIndex: number; positionTitle: string }> = [];
{
  const payload = {
    spreadId: 'three-time',
    question: '近期项目推进节奏如何把握？',
    allowReversed: true,
    majorOnly: false,
    seed: 'tarot-seed-2026',
  };
  const r1 = await app.inject({ method: 'POST', url: '/api/tarot/draw', payload });
  const r2 = await app.inject({ method: 'POST', url: '/api/tarot/draw', payload });
  assert.equal(r1.statusCode, 200, r1.body);
  assert.equal(r2.statusCode, 200, r2.body);

  const b1 = r1.json();
  const b2 = r2.json();
  assert.equal(b1.cards.length, 3);
  assert.deepEqual(
    b1.cards.map((c: { card: { id: string }; orientation: string }) => `${c.card.id}:${c.orientation}`),
    b2.cards.map((c: { card: { id: string }; orientation: string }) => `${c.card.id}:${c.orientation}`),
    '相同 seed 抽牌结果应完全一致',
  );
  const uniqueIds = new Set(b1.cards.map((c: { card: { id: string } }) => c.card.id));
  assert.equal(uniqueIds.size, 3, '单次抽牌不得出现重复牌');

  drawnCards = b1.cards.map((c: { positionIndex: number; positionTitle: string; orientation: 'upright' | 'reversed'; card: { id: string } }) => ({
    cardId: c.card.id,
    orientation: c.orientation,
    positionIndex: c.positionIndex,
    positionTitle: c.positionTitle,
  }));

  // 仅大阿卡纳 + 禁用逆位
  const rMajor = await app.inject({
    method: 'POST',
    url: '/api/tarot/draw',
    payload: { spreadId: 'choice', majorOnly: true, allowReversed: false },
  });
  assert.equal(rMajor.statusCode, 200);
  const bMajor = rMajor.json();
  assert.equal(bMajor.cards.length, 5);
  assert.ok(bMajor.cards.every((c: { card: { arcana: string } }) => c.card.arcana === 'major'));
  assert.ok(bMajor.cards.every((c: { orientation: string }) => c.orientation === 'upright'));
}

// ── 4. POST /api/tarot/interpret（mock 模式下返回规则解读 + 非法牌号拒绝）──
{
  const res = await app.inject({
    method: 'POST',
    url: '/api/tarot/interpret',
    payload: {
      spreadId: 'three-time',
      question: '近期项目推进节奏如何把握？',
      cards: drawnCards,
    },
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = res.json();
  assert.equal(body.spreadId, 'three-time');
  assert.equal(body.fallback, true);
  assert.ok(body.text.includes('圣三角'));
  assert.ok(body.disclaimer.length > 10);

  const badCard = await app.inject({
    method: 'POST',
    url: '/api/tarot/interpret',
    payload: {
      spreadId: 'single',
      cards: [{ cardId: 'not-a-card', orientation: 'upright' }],
    },
  });
  assert.equal(badCard.statusCode, 400);
  assert.equal(badCard.json().error.code, 'INVALID_CARD_ID');
}

console.log('[tarot.test.ts] ok');
