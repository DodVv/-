import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { TOPIC_LABEL } from '../lib/ziwei/db-analysis';
import type { ZiweiChart } from '../lib/ziwei/types';
import type { AppConfig } from './config';
import { BadRequestError, HttpError, NotFoundError } from './errors';
import type { ChartRecord, Repo } from './repo/types';
import { analyzeChart, buildChart, type ChartInput } from './services/chart-service';
import {
  buildChartPrompt,
  chartHash,
  interpretChart,
  isTopic,
  PROMPT_VERSION,
  TOPICS,
} from './services/interpret-service';
import type { LlmClient } from './services/llm';
import { guideRoutes } from './guide/routes';
import { faceRoutes } from './face/routes';
import { tarotRoutes } from './tarot/routes';
import { dialogue } from './guide/dialogue';
import { archiveDialogue } from './guide/dialogue-archive';
import type { VisionClient } from './face/vision-client';

export interface AppDeps {
  config: AppConfig;
  repo: Repo;
  llm: LlmClient;
  vision?: VisionClient;
  logger?: boolean;
}

const chartBodySchema = {
  type: 'object',
  required: ['gender', 'year', 'month', 'day'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', maxLength: 40 },
    gender: { type: 'string', enum: ['male', 'female'] },
    year: { type: 'integer', minimum: 1900, maximum: 2100 },
    month: { type: 'integer', minimum: 1, maximum: 12 },
    day: { type: 'integer', minimum: 1, maximum: 31 },
    clockHour: { type: 'integer', minimum: 0, maximum: 23 },
    clockMinute: { type: 'integer', minimum: 0, maximum: 59 },
    unknownTime: { type: 'boolean' },
    longitude: { type: 'number', minimum: -180, maximum: 180 },
    city: { type: 'string', maxLength: 40 },
    province: { type: 'string', maxLength: 40 },
    leapMonth: { type: 'string', enum: ['split', 'next-month', 'prev-month', 'origin-month'] },
    save: { type: 'boolean' },
  },
} as const;

const interpretBodySchema = {
  type: 'object',
  required: ['topic'],
  additionalProperties: false,
  properties: {
    chartId: { type: 'string', maxLength: 64 },
    chart: { type: 'object', additionalProperties: true },
    topic: { type: 'string', enum: TOPICS },
    targetYear: { type: 'integer', minimum: 1900, maximum: 2100 },
    question: { type: 'string', maxLength: 200 },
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

const USER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** 开发调试页（纯静态，无构建步骤）。 */
const DEBUG_PAGE = readFileSync(new URL('./http/debug-page.html', import.meta.url), 'utf8');

function userIdOf(request: FastifyRequest, headerName: string): string {
  const raw = request.headers[headerName];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return 'anonymous';
  if (!USER_ID_RE.test(value)) {
    throw new BadRequestError('INVALID_USER_ID', `${headerName} 只允许字母、数字、下划线与短横线（≤64 字符）`);
  }
  return value;
}

function isZiweiChart(value: unknown): value is ZiweiChart {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return (
    Array.isArray(c.palaces) &&
    c.palaces.length === 12 &&
    typeof c.mingGongBranch === 'number' &&
    !!c.birthInfo &&
    Array.isArray(c.daXians)
  );
}

function summarize(record: ChartRecord) {
  const birth = record.birthInput as Record<string, unknown>;
  return {
    id: record.id,
    name: record.name ?? null,
    createdAt: record.createdAt,
    birth: {
      year: birth.year,
      month: birth.month,
      day: birth.day,
      clockHour: birth.clockHour ?? null,
      clockMinute: birth.clockMinute ?? null,
      unknownTime: birth.unknownTime === true,
      gender: birth.gender,
      city: birth.city ?? null,
    },
    mingGongBranch: record.chart.mingGongBranch,
    wuxingJuName: record.chart.wuxingJuName,
  };
}

export function buildApp({ config, repo, llm, vision, logger = false }: AppDeps): FastifyInstance {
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
        error: {
          code: 'VALIDATION_FAILED',
          message: err.message,
          details: err.validation,
        },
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
    repo: repo.kind,
    llm: llm.mode,
    llmReady: llm.mode === 'deepseek',
    model: llm.model,
    promptVersion: PROMPT_VERSION,
    topics: TOPICS.length,
    time: new Date().toISOString(),
  }));

  // 浏览器里直接试：打开 http://127.0.0.1:8787/ 即可排盘、看解读。
  app.get('/', async (_request, reply) => reply.type('text/html; charset=utf-8').send(DEBUG_PAGE));
  app.get('/debug', async (_request, reply) => reply.redirect('/', 302));

  app.post('/api/chart', { schema: { body: chartBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as ChartInput & { save?: boolean };
    const result = buildChart(body);

    let chartId: string | null = null;
    const save = body.save !== false && (userId !== 'anonymous' || config.allowAnonymousSave);
    if (save) {
      const record: ChartRecord = {
        id: randomUUID(),
        userId,
        name: body.name,
        birthInput: { ...body } as Record<string, unknown>,
        chart: result.chart,
        createdAt: new Date().toISOString(),
      };
      await repo.saveChart(record);
      chartId = record.id;
    }

    return {
      chartId,
      saved: chartId !== null,
      birthInfo: result.birthInfo,
      chart: result.chart,
      meta: result.meta,
      analysis: result.analysis,
    };
  });

  app.get('/api/charts', { schema: { querystring: listQuerySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { limit, offset } = request.query as { limit: number; offset: number };
    const items = await repo.listCharts(userId, limit, offset);
    return {
      items: items.map(summarize),
      limit,
      offset,
      nextOffset: items.length === limit ? offset + limit : null,
    };
  });

  app.get('/api/charts/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const record = await repo.getChart(id, userId);
    if (!record) throw new NotFoundError('命盘记录不存在');
    return {
      id: record.id,
      name: record.name ?? null,
      createdAt: record.createdAt,
      birthInput: record.birthInput,
      chart: record.chart,
      analysis: analyzeChart(record.chart),
    };
  });

  app.delete('/api/charts/:id', { schema: { params: idParamsSchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const { id } = request.params as { id: string };
    const deleted = await repo.deleteChart(id, userId);
    if (!deleted) throw new NotFoundError('命盘记录不存在');
    return { deleted: true, id };
  });

  app.post('/api/chart/interpret', { schema: { body: interpretBodySchema } }, async (request) => {
    const userId = userIdOf(request, config.userIdHeader);
    const body = request.body as {
      chartId?: string;
      chart?: unknown;
      topic: string;
      targetYear?: number;
      question?: string;
      refresh?: boolean;
    };

    if (!body.chartId && !body.chart) {
      throw new BadRequestError('CHART_REQUIRED', 'chartId 与 chart 至少提供一个');
    }
    if (!isTopic(body.topic)) {
      throw new BadRequestError('INVALID_TOPIC', `topic 必须是：${TOPICS.join(' / ')}`);
    }

    let chart: ZiweiChart;
    if (body.chartId) {
      const record = await repo.getChart(body.chartId, userId);
      if (!record) throw new NotFoundError('命盘记录不存在');
      chart = record.chart;
    } else {
      if (!isZiweiChart(body.chart)) {
        throw new BadRequestError('INVALID_CHART', 'chart 必须是 /api/chart 返回的完整命盘对象');
      }
      chart = body.chart;
    }

    const cleanQuestion = body.question?.trim() || undefined;
    const result = await interpretChart(chart, body.topic, {
      repo,
      llm,
      config,
      targetYear: body.targetYear,
      question: cleanQuestion,
      refresh: body.refresh === true,
    });

    return {
      chartHash: chartHash(chart),
      topic: body.topic,
      label: result.label,
      targetYear: body.targetYear ?? null,
      question: cleanQuestion ?? null,
      text: result.record.text,
      basis: result.basis,
      cached: result.cached,
      model: result.record.model,
      promptVersion: result.record.promptVersion,
      usage: result.usage ?? null,
      createdAt: result.record.createdAt,
    };
  });

  // 调试用：只返回拼好的 prompt，不调模型、不落库。方便核对「解读依据」。
  app.post('/api/chart/prompt', { schema: { body: interpretBodySchema } }, async (request) => {
    const body = request.body as {
      chartId?: string;
      chart?: unknown;
      topic: string;
      targetYear?: number;
      question?: string;
    };
    if (!isTopic(body.topic)) {
      throw new BadRequestError('INVALID_TOPIC', `topic 必须是：${TOPICS.join(' / ')}`);
    }
    const userId = userIdOf(request, config.userIdHeader);

    let chart: ZiweiChart;
    if (body.chartId) {
      const record = await repo.getChart(body.chartId, userId);
      if (!record) throw new NotFoundError('命盘记录不存在');
      chart = record.chart;
    } else {
      if (!isZiweiChart(body.chart)) {
        throw new BadRequestError('INVALID_CHART', 'chart 必须是 /api/chart 返回的完整命盘对象');
      }
      chart = body.chart;
    }

    const cleanQuestion = body.question?.trim() || undefined;
    return {
      topic: body.topic,
      label: TOPIC_LABEL[body.topic],
      ...buildChartPrompt(chart, body.topic, { targetYear: body.targetYear, question: cleanQuestion }),
    };
  });

  app.post('/api/dialogue', {bodyLimit: 24*1024}, async (request, reply) => {
    const result = await dialogue(request.body, llm);
    return reply.code(result.status).send(result.body);
  });
  app.post('/api/dialogue/archive', {bodyLimit: 24*1024}, async (request, reply) => {
    const result = await archiveDialogue(repo, userIdOf(request, config.userIdHeader), request.body);
    return reply.code(result.status).send(result.body);
  });
  guideRoutes(app, { config, repo, llm, userIdOf });
  faceRoutes(app, { config, vision });
  tarotRoutes(app, { llm });

  return app;
}
