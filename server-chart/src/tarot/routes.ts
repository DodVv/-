import type { FastifyInstance } from 'fastify';
import type { LlmClient } from '../services/llm';
import { TAROT_DECK, TAROT_SPREADS } from './deck';
import { drawTarotSpread, interpretTarot } from './service';
import type { TarotDrawRequest, TarotInterpretRequest } from './types';

const SPREAD_IDS = TAROT_SPREADS.map((s) => s.id);

const drawBodySchema = {
  type: 'object',
  required: ['spreadId'],
  additionalProperties: false,
  properties: {
    spreadId: { type: 'string', enum: SPREAD_IDS },
    question: { type: 'string', maxLength: 200 },
    allowReversed: { type: 'boolean' },
    majorOnly: { type: 'boolean' },
    seed: { type: 'string', maxLength: 64 },
  },
} as const;

const interpretBodySchema = {
  type: 'object',
  required: ['spreadId', 'cards'],
  additionalProperties: false,
  properties: {
    spreadId: { type: 'string', enum: SPREAD_IDS },
    question: { type: 'string', maxLength: 200 },
    cards: {
      type: 'array',
      minItems: 1,
      maxItems: 10,
      items: {
        type: 'object',
        required: ['cardId', 'orientation'],
        additionalProperties: false,
        properties: {
          cardId: { type: 'string', maxLength: 32 },
          orientation: { type: 'string', enum: ['upright', 'reversed'] },
          positionIndex: { type: 'integer', minimum: 0, maximum: 9 },
          positionTitle: { type: 'string', maxLength: 40 },
        },
      },
    },
  },
} as const;

export function tarotRoutes(app: FastifyInstance, deps: { llm: LlmClient }): void {
  app.get('/api/tarot/spreads', async () => {
    return {
      deckSize: TAROT_DECK.length,
      majorCount: 22,
      minorCount: 56,
      spreads: TAROT_SPREADS,
    };
  });

  app.post<{ Body: TarotDrawRequest }>(
    '/api/tarot/draw',
    { schema: { body: drawBodySchema } },
    async (req) => drawTarotSpread(req.body),
  );

  app.post<{ Body: TarotInterpretRequest }>(
    '/api/tarot/interpret',
    { schema: { body: interpretBodySchema } },
    async (req) => interpretTarot(req.body, deps),
  );
}
