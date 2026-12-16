import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import type { CastMethod, LiuyaoChart, YaoThrowValue } from '../lib/liuyao/types';
import type { AppConfig } from './config';
import { BadRequestError, HttpError, NotFoundError } from './errors';
import type { DivineRecord, Repo } from './repo/types';
import { castLiuyao, checkQuestionSafety, tossCoins } from './services/divine-service';
import { buildDivinePrompt, interpretDivine, DIVINE_PROMPT_VERSION } from './services/interpret-service';
import type { LlmClient } from './services/llm';
import { castMeihuaChecked } from './services/meihua-service';
import { interpretMeihua, MEIHUA_PROMPT_VERSION } from './services/meihua-interpret-service';
import type { MeihuaCastInput } from '../lib/meihua/types';

export interface AppDeps {
  config: AppConfig;
  repo: Repo;
  llm: LlmClient;
  logger?: boolean;
}

const USER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

const divineBodySchema = {
  type: 'object',
  required: ['datetime', 'question', 'method'],
  additionalProperties: false,
  properties: {
    datetime: { type: 'string', minLength: 10, maxLength: 64 },
    question: { type: 'string', minLength: 1, maxLength: 200 },
    method: { type: 'string', enum: ['time', 'coin'] },
    throws: {
      type: 'array',
      minItems: 6,
      maxItems: 6,
      items: { type: 'integer', enum: [6, 7, 8, 9] },
    },
    save: { type: 'boolean' },
  },
} as const;

const interpretBodySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    divineId: { type: 'string', maxLength: 64 },
    chart: { type: 'object', additionalProperties: true },
    refresh: { type: 'boolean' },
  },
} as const;

const meihuaBodySchema = {
  type: 'object',
  required: ['datetime', 'question', 'method'],
  additionalProperties: false,
  properties: {
    datetime: { type: 'string', minLength: 10, maxLength: 64 },
    question: { type: 'string', minLength: 1, maxLength: 200 },
    method: { type: 'string', enum: ['time', 'number', 'text'] },
    numbers: {
      type: 'array',
      minItems: 2,
      maxItems: 3,
      items: { type: 'integer', minimum: 1, maximum: 999999999 },
    },
    rawNumberText: { type: 'string', maxLength: 64 },
    includeHour: { type: 'boolean' },
    text: { type: 'string', maxLength: 64 },
    waiYing: { type: 'string', maxLength: 100 },
    refresh: { type: 'boolean' },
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

function userIdOf(request: FastifyRequest, headerName: string): string {
  const raw = request.headers[headerName];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return 'anonymous';
  if (!USER_ID_RE.test(value)) {
    throw new BadRequestError('INVALID_USER_ID', `${headerName} 只允许字母、数字、下划线与短横线（≤64 字符）`);
  }
  return value;
}

function isLiuyaoChart(value: unknown): value is LiuyaoChart {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  const calendar = c.calendar as Record<string, unknown> | null;
  const benGua = c.benGua as Record<string, unknown> | null;
  const analysis = c.analysis as Record<string, unknown> | null;

  // 先验证重建卦象所需的最小骨架，避免畸形输入进入历法与装卦计算。
  if (
    typeof c.question !== 'string' ||
    c.question.trim().length === 0 ||
    c.question.length > 200 ||
    (c.method !== 'time' && c.method !== 'coin') ||
    !Array.isArray(c.lines) ||
    c.lines.length !== 6 ||
    !Array.isArray(c.throws) ||
    c.throws.length !== 6 ||
    !c.throws.every((v) => v === 6 || v === 7 || v === 8 || v === 9) ||
    !calendar ||
    typeof calendar.isoDatetime !== 'string' ||
    typeof calendar.solarText !== 'string' ||
    typeof calendar.lunarText !== 'string' ||
    typeof calendar.monthBranch !== 'string' ||
    typeof calendar.dayStem !== 'string' ||
    typeof calendar.dayBranch !== 'string' ||
    !calendar.fourPillars ||
    typeof calendar.fourPillars !== 'object' ||
    !benGua ||
    typeof benGua.code !== 'string' ||
    !/^[01]{6}$/.test(benGua.code) ||
    !analysis ||
    !Array.isArray(analysis.movingPositions)
  ) {
    return false;
  }

  const throws = c.throws as YaoThrowValue[];
  const expectedCode = throws.map((v) => (v === 7 || v === 9 ? '1' : '0')).join('');
  if (benGua.code !== expectedCode) return false;

  const movingPositions: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    const line = c.lines[i] as Record<string, unknown> | null;
    if (!line || typeof line !== 'object') return false;
    const rawValue = throws[i];
    const isMoving = rawValue === 6 || rawValue === 9;
    const yinYang = rawValue === 7 || rawValue === 9 ? 1 : 0;
    if (
      line.position !== i + 1 ||
      line.rawValue !== rawValue ||
      line.isMoving !== isMoving ||
      line.yinYang !== yinYang ||
      typeof line.stem !== 'string' ||
      typeof line.branch !== 'string' ||
      line.ganZhi !== `${line.stem}${line.branch}` ||
      line.changed !== undefined && (typeof line.changed !== 'object' || line.changed === null) ||
      !line.changed !== !isMoving
    ) {
      return false;
    }
    if (isMoving) movingPositions.push(i + 1);
  }
  if (!isDeepStrictEqual(analysis.movingPositions, movingPositions)) return false;

  checkQuestionSafety(c.question);
  try {
    // 内联数据不可信：由服务端重新排盘，完整比对历法、干支、动爻与规则分析。
    const expected = castLiuyao({
      datetime: calendar.isoDatetime as string,
      question: c.question,
      method: c.method,
      throws,
    });
    return isDeepStrictEqual(c, expected);
  } catch (err) {
    if (err instanceof BadRequestError) throw err;
    // 畸形内联数据统一由路由转换为 400，不能因重建过程异常变成 500。
    return false;
  }
}

function summarize(record: DivineRecord) {
  return {
    id: record.id,
    question: record.question,
    method: record.method,
    createdAt: record.createdAt,
    benGuaName: record.chart.benGua.name,
    bianGuaName: record.chart.bianGua?.name ?? null,
    trendTag: record.chart.analysis.trendTag,
  };
}

export function buildApp({ config, repo, llm, logger = false }: AppDeps): FastifyInstance {
  const app = Fastify({
    logger: logger ? { level: process.env.LOG_LEVEL || 'info' } : false,
    bodyLimit: config.bodyLimit,
  });

  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    reply.header('Access-Control-Allow-Origin', origin || '*');
    reply.header('Vary', 'Origin');
    reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-user-id');
    reply.header('Access-Control-Max-Age', '86400');
    if (request.method === 'OPTIONS') {
      return reply.code(204).send();
    }
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }
    const err = error as Error & { validation?: unknown };
    if (err.validation) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_FAILED', message: err.message, details: err.validation },
      });
    }
    request.log.error(error);
    return reply.code(500).send({ error: { code: 'INTERNAL', message: '服务内部错误' } });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: { code: 'NOT_FOUND', message: `路由不存在：${request.method} ${request.url}` },
    });
  });

  app.get('/healthz', async () => ({
    ok: true,
    service: 'server-divine',
    algorithm: 'liuyao-najia',
    algorithms: ['liuyao-najia', 'meihua-yishu'],
    repo: repo.kind,
    llm: llm.mode,
    llmReady: llm.mode === 'deepseek',
    model: llm.model,
    promptVersion: DIVINE_PROMPT_VERSION,
    meihuaPromptVersion: MEIHUA_PROMPT_VERSION,
    time: new Date().toISOString(),
  }));

  app.post('/api/divine/toss', async () => tossCoins());

  app.post('/api/divine', { schema: { body: divineBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as {
      datetime: string;
      question: string;
      method: CastMethod;
      throws?: YaoThrowValue[];
      save?: boolean;
    };

    const chart = castLiuyao({
      datetime: body.datetime,
      question: body.question,
      method: body.method,
      throws: body.throws,
    });

    let divineId: string | null = null;
    const save = body.save !== false && (userId !== 'anonymous' || config.allowAnonymousSave);
    if (save) {
      const record: DivineRecord = {
        id: randomUUID(),
        userId,
        question: chart.question,
        method: chart.method,
        inputData: { ...body },
        chart,
        createdAt: new Date().toISOString(),
      };
      await repo.saveDivine(record);
      divineId = record.id;
    }

    return {
      divineId,
      saved: divineId !== null,
      chart,
    };
  });

  app.get('/api/divines', { schema: { querystring: listQuerySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { limit, offset } = request.query as { limit: number; offset: number };
    const items = await repo.listDivines(userId, limit, offset);
    return {
      items: items.map(summarize),
      limit,
      offset,
      nextOffset: items.length === limit ? offset + limit : null,
    };
  });

  app.get('/api/divines/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const record = await repo.getDivine(id, userId);
    if (!record) throw new NotFoundError('占卜记录不存在');
    return record;
  });

  app.delete('/api/divines/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const deleted = await repo.deleteDivine(id, userId);
    if (!deleted) throw new NotFoundError('占卜记录不存在');
    return { deleted: true, id };
  });

  app.post('/api/divine/interpret', { schema: { body: interpretBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as { divineId?: string; chart?: unknown; refresh?: boolean };

    if (!body.divineId && !body.chart) {
      throw new BadRequestError('DIVINE_REQUIRED', 'divineId 与 chart 至少提供一个');
    }

    let chart: LiuyaoChart;
    if (body.divineId) {
      const record = await repo.getDivine(body.divineId, userId);
      if (!record) throw new NotFoundError('占卜记录不存在');
      chart = record.chart;
    } else {
      if (!isLiuyaoChart(body.chart)) {
        throw new BadRequestError('INVALID_DIVINE_CHART', 'chart 必须是 /api/divine 返回的完整卦象对象');
      }
      chart = body.chart;
    }

    return interpretDivine(chart, {
      repo,
      llm,
      config,
      refresh: body.refresh === true,
    });
  });

  app.post('/api/divine/prompt', { schema: { body: interpretBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as { divineId?: string; chart?: unknown };

    if (!body.divineId && !body.chart) {
      throw new BadRequestError('DIVINE_REQUIRED', 'divineId 与 chart 至少提供一个');
    }

    let chart: LiuyaoChart;
    if (body.divineId) {
      const record = await repo.getDivine(body.divineId, userId);
      if (!record) throw new NotFoundError('占卜记录不存在');
      chart = record.chart;
    } else {
      if (!isLiuyaoChart(body.chart)) {
        throw new BadRequestError('INVALID_DIVINE_CHART', 'chart 必须是 /api/divine 返回的完整卦象对象');
      }
      chart = body.chart;
    }

    return buildDivinePrompt(chart);
  });

  // ---------------- 梅花易数（时间 / 数字 / 汉字笔画起卦 + DeepSeek 解卦） ----------------
  app.post('/api/divine/meihua', { schema: { body: meihuaBodySchema } }, async (request) => {
    const body = request.body as MeihuaCastInput;
    const chart = castMeihuaChecked(body);
    return { chart };
  });

  app.post('/api/divine/meihua/interpret', { schema: { body: meihuaBodySchema } }, async (request) => {
    const body = request.body as MeihuaCastInput & { refresh?: boolean };
    const chart = castMeihuaChecked(body);
    const interpretation = await interpretMeihua(chart, {
      repo,
      llm,
      config,
      refresh: body.refresh === true,
    });
    return {
      chart,
      ...interpretation,
    };
  });

  return app;
}
