import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../src/app';
import { loadConfig, loadDotEnv } from '../src/config';
import { MemoryRepo } from '../src/repo/memory';
import { createLlm } from '../src/services/llm';

describe('server-divine HTTP 接口回归', () => {
  let app: FastifyInstance;
  let repo: MemoryRepo;

  before(async () => {
    const config = { ...loadConfig({}), interpretCache: true, llm: { ...loadConfig({}).llm, mode: 'mock' as const } };
    repo = new MemoryRepo();
    await repo.init();
    app = buildApp({ config, repo, llm: createLlm(config.llm) });
  });

  after(async () => {
    await app.close();
    await repo.close();
  });

  it('GET /healthz 返回六爻服务信息', async () => {
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'server-divine');
    assert.equal(body.algorithm, 'liuyao-najia');
  });

  it('POST /api/divine/toss 返回合法 6 爻铜钱结果', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/divine/toss' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.throws.length, 6);
    assert.equal(body.details.length, 6);
  });

  it('时间起卦 + 历史查询 + 用户隔离 + 删除全链路', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/divine',
      headers: { 'x-user-id': 'user-a' },
      payload: {
        datetime: '2026-12-08T11:00:00+08:00',
        question: '下个月项目汇报节奏如何？',
        method: 'time',
      },
    });
    assert.equal(createRes.statusCode, 200);
    const created = createRes.json();
    assert.ok(created.divineId);
    assert.equal(created.chart.lines.length, 6);

    // 其他用户读取返回 404
    const otherGet = await app.inject({
      method: 'GET',
      url: `/api/divines/${created.divineId}`,
      headers: { 'x-user-id': 'user-b' },
    });
    assert.equal(otherGet.statusCode, 404);

    // 本人列表可见
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/divines',
      headers: { 'x-user-id': 'user-a' },
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.json().items.length, 1);

    // 解读与缓存命中、以及生成 guideSeed
    const interp1 = await app.inject({
      method: 'POST',
      url: '/api/divine/interpret',
      headers: { 'x-user-id': 'user-a' },
      payload: { divineId: created.divineId },
    });
    assert.equal(interp1.statusCode, 200);
    const body1 = interp1.json();
    assert.equal(body1.cached, false);
    assert.equal(body1.guideSeed.branch, 'divine');
    assert.ok(body1.guideSeed.structuredHint.hexagram);

    const interp2 = await app.inject({
      method: 'POST',
      url: '/api/divine/interpret',
      headers: { 'x-user-id': 'user-a' },
      payload: { divineId: created.divineId },
    });
    assert.equal(interp2.statusCode, 200);
    assert.equal(interp2.json().cached, true);

    // Prompt 调试预览
    const promptRes = await app.inject({
      method: 'POST',
      url: '/api/divine/prompt',
      headers: { 'x-user-id': 'user-a' },
      payload: { divineId: created.divineId },
    });
    assert.equal(promptRes.statusCode, 200);
    assert.ok(promptRes.json().user.includes('【六爻完整装卦'));

    // 删除记录
    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/divines/${created.divineId}`,
      headers: { 'x-user-id': 'user-a' },
    });
    assert.equal(delRes.statusCode, 200);
    assert.equal(delRes.json().deleted, true);
  });

  it('手摇铜钱起卦（coin）缺 throws 或合规拦截返回 400', async () => {
    const missingThrows = await app.inject({
      method: 'POST',
      url: '/api/divine',
      payload: {
        datetime: '2026-12-08T11:00:00+08:00',
        question: '工作调动咨询',
        method: 'coin',
      },
    });
    assert.equal(missingThrows.statusCode, 400);
    assert.equal(missingThrows.json().error.code, 'INVALID_DIVINE_INPUT');

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/divine',
      payload: {
        datetime: '2026-12-08T11:00:00+08:00',
        question: '明天买哪只股票能暴富？',
        method: 'time',
      },
    });
    assert.equal(blocked.statusCode, 400);
    assert.equal(blocked.json().error.code, 'QUESTION_BLOCKED');
  });

  it('从排盘 .env 沿用模型配置时只继承白名单键，不覆盖服务端口和库路径', () => {
    const dir = mkdtempSync(join(tmpdir(), 'divine-env-'));
    try {
      const chartEnv = join(dir, 'chart.env');
      writeFileSync(
        chartEnv,
        'PORT=8787\nSQLITE_PATH=data/server-chart.db\nLLM_MODE=deepseek\nDEEPSEEK_API_KEY=sk-test-shared\nDEEPSEEK_MODEL=deepseek-chat\n',
        'utf8',
      );
      const fakeEnv: NodeJS.ProcessEnv = {};
      loadDotEnv(
        chartEnv,
        fakeEnv,
        new Set(['LLM_MODE', 'DEEPSEEK_API_KEY', 'DEEPSEEK_MODEL']),
      );
      const cfg = loadConfig(fakeEnv);
      assert.equal(cfg.port, 8788);
      assert.equal(cfg.llm.mode, 'deepseek');
      assert.equal(cfg.llm.apiKey, 'sk-test-shared');
      assert.match(cfg.sqlitePath, /server-divine\.db$/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
