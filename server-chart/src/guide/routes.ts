import { checkedRecord } from './confirmation';
import { CONFIRMATION_STATES } from './types';
import { guideDay } from './schedule';
/**
 * 行动引导 —— 路由接入
 *
 * 用法：把 guideRoutes 合并进 server-chart/src/app.ts 的 buildApp()，
 *       在 `return app;` 之前调用 guideRoutes(app, { config, repo, llm })。
 *
 * 完全沿用现有约定：
 *   - Fastify JSON Schema（additionalProperties: false）
 *   - 错误抛 HttpError 子类，交给 app 的 setErrorHandler
 *   - x-user-id 走 userIdOf()
 *   - 时间一律 ISO 8601 UTC
 */

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { TOPIC_LABEL } from '../../lib/ziwei/db-analysis';
import type { AppConfig } from '../config';
import { BadRequestError, NotFoundError } from '../errors';
import type { Repo } from '../repo/types';
import type { LlmClient } from '../services/llm';
import {
  deleteGuide,
  guide,
  getGuide,
  listGuides,
  reviewGuide,
} from './service';
import type { GuideRequest, GuideTopic } from './types';

const TOPIC_KEYS = Object.keys(TOPIC_LABEL);

// ---- JSON Schema ----

const yaoPosition = { type: 'integer', minimum: 1, maximum: 6 } as const;

const hypothesisSchema = {
  type: 'object',
  required: ['branch', 'statement'],
  additionalProperties: false,
  properties: {
    branch: { type: 'string', enum: ['chart', 'divine'] },
    topic: { type: 'string', enum: TOPIC_KEYS },
    statement: { type: 'string', minLength: 4, maxLength: 1200 },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    source: {
      type: 'object',
      additionalProperties: false,
      properties: {
        endpoint: { type: 'string' },
        chartHash: { type: 'string' },
        divineHash: { type: 'string', pattern: '^[a-f0-9]{64}$' },
        mode: { type: 'string', enum: ['llm', 'rule-only'] },
        promptVersion: { type: 'string' },
        model: { type: 'string' },
      },
    },
    structuredHint: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mingGongBranch: { type: 'integer' },
        wuxingJuName: { type: 'string' },
        mainStars: { type: 'array', items: { type: 'string' }, maxItems: 6 },
        patterns: { type: 'array', items: { type: 'string' }, maxItems: 8 },
        hexagram: { type: 'string' },
        benGuaName: { type: 'string', minLength: 1, maxLength: 16 },
        bianGuaName: { type: ['string', 'null'], minLength: 1, maxLength: 16 },
        shiPosition: yaoPosition,
        yingPosition: yaoPosition,
        movingPositions: { type: 'array', maxItems: 6, uniqueItems: true, items: yaoPosition },
      },
    },
  },
} as const;

const guideBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['context'],
  anyOf: [{ required: ['divinationHypothesis'] }, { required: ['userQuestion'] }],
  properties: {
    actionConfirmation: {
      type: 'object', additionalProperties: false, required: ['kind', 'permission'],
      properties: {
        kind: { type: 'string', enum: ['photo', 'podcast', 'change'] },
        permission: { type: 'string', enum: CONFIRMATION_STATES },
        slot: { type: 'string', enum: CONFIRMATION_STATES },
      },
    },
    divinationHypothesis: hypothesisSchema,
    userQuestion: { type: 'string', minLength: 2, maxLength: 200 },
    context: {
      type: 'object',
      required: ['userId'],
      additionalProperties: false,
      properties: {
        userId: { type: 'string', minLength: 1, maxLength: 64 },
        locale: { type: 'string', enum: ['zh-CN'] },
        mood: { type: 'string', enum: ['calm', 'anxious', 'low', 'eager', 'unknown'] },
        chartId: { type: 'string', maxLength: 64 },
        historySummary: {
          type: 'array',
          maxItems: 3,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['guideId', 'mainAction', 'reviewResult'],
            properties: {
              guideId: { type: 'string', maxLength: 64 },
              mainAction: { type: 'string', maxLength: 500 },
              observation: { type: 'string', maxLength: 500 },
              reviewResult: { type: 'string', enum: ['done', 'partial', 'not-done'] },
            },
          },
        },
      },
    },
    options: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mode: { type: 'string', enum: ['auto', 'rule-only', 'llm'] },
        horizon: { type: 'string', enum: ['today', 'week', 'month'] },
        refresh: { type: 'boolean' },
      },
    },
  },
} as const;

const listQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
} as const;

const idParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', maxLength: 64 } },
} as const;

const reviewBodySchema = {
  type: 'object',
  required: ['guideId', 'result'],
  additionalProperties: false,
  properties: {
    guideId: { type: 'string', maxLength: 64 },
    result: { type: 'string', enum: ['done', 'partial', 'not-done'] },
    note: { type: 'string', maxLength: 500 },
    completedAt: { type: 'string', format: 'date-time' },
  },
} as const;

export interface GuideRouteDeps {
  config: AppConfig;
  repo: Repo;
  llm: LlmClient;
  /** 复用 app.ts 里已有的 userIdOf */
  userIdOf: (request: FastifyRequest, headerName: string) => string;
}

export function guideRoutes(app: FastifyInstance, deps: GuideRouteDeps): void {
  const { config, repo, llm, userIdOf } = deps;
  const services = { repo, llm, config };

  // 生成行动引导
  app.post('/api/guide', { schema: { body: guideBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as GuideRequest;

    // 以请求头为准，防止前端伪造 context.userId 越权；匿名请求默认不落库
    const save = userId !== 'anonymous' || config.allowAnonymousSave;
    const req: GuideRequest = {
      ...body,
      context: { ...body.context, userId },
      options: { ...body.options, save },
    };
    return guide(req, services);
  });

  // 历史列表
  app.get('/api/guides', { schema: { querystring: listQuerySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { limit, offset } = request.query as { limit: number; offset: number };
    const items = await listGuides(userId, limit, offset, { repo });
    return {
      items: items.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        mainAction: r.mainAction ?? null,
        actionDueAt: r.actionDueAt ?? null,
        topic: r.topic ?? null,
        reviewedAt: r.reviewedAt ?? null,
        reviewResult: r.reviewResult ?? null,
        chartId: r.chartId ?? null,
        chartHash: r.chartHash ?? null,
        promptVersion: r.promptVersion,
        model: r.model,
        cacheHit: r.cacheHit,
      })),
      limit,
      offset,
      nextOffset: items.length === limit ? offset + limit : null,
    };
  });

  // 单条详情
  app.get('/api/guide/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const res = await getGuide(id, userId, { repo });
    if (!res) throw new NotFoundError('行动引导记录不存在');
    return res;
  });

  // 删除（隐私合规）
  app.delete('/api/guide/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const ok = await deleteGuide(id, userId, { repo });
    if (!ok) throw new NotFoundError('行动引导记录不存在');
    return { deleted: true, id };
  });

  // 复盘
  app.post('/api/guide/review', { schema: { body: reviewBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as {
      guideId: string;
      result: 'done' | 'partial' | 'not-done';
      note?: string;
      completedAt?: string;
    };
    return reviewGuide(body, userId, { repo });
  });

  // 今日待办（首页卡片）
  app.get('/api/guide/today', async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { date, end } = guideDay(new Date());
    const items = (await repo.listDueGuides(userId, new Date(end).toISOString(), 5)).map(checkedRecord);
    return {
      date,
      items: items.map((r) => ({
        id: r.id,
        mainAction: r.mainAction ?? null,
        actionDueAt: r.actionDueAt ?? null,
        topic: r.topic ?? null,
      })),
    };
  });
}

/** 校验 topic 辅助（若想在业务层再拦一道） */
export function assertTopic(value: string): asserts value is GuideTopic {
  if (!(value in TOPIC_LABEL)) {
    throw new BadRequestError('INVALID_TOPIC', `topic 必须是：${TOPIC_KEYS.join(' / ')}`);
  }
}
