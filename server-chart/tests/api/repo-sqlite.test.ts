/** M2 持久化回归：sqlite 仓储（开发默认存储）的落库、跨连接读取与缓存查询。 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SqliteRepo } from '../../src/repo/sqlite';
import { generateChart } from '../../lib/ziwei/algorithm';

const dir = mkdtempSync(join(tmpdir(), 'server-chart-repo-'));
const file = join(dir, 'test.db');

const chart = generateChart({ year: 1990, month: 6, day: 15, hour: 7, gender: 'male' });
const chartRecord = {
  id: randomUUID(),
  userId: 'u1',
  name: '测试',
  birthInput: { year: 1990, month: 6, day: 15 },
  chart,
  createdAt: new Date().toISOString(),
};

// 写入 → 关闭 → 重新打开：验证真持久化
{
  const repo = new SqliteRepo(file);
  await repo.init();
  await repo.saveChart(chartRecord);
  await repo.saveInterpretation({
    id: randomUUID(),
    chartHash: 'hash-1',
    topic: 'love',
    model: 'mock-model',
    promptVersion: 'v1',
    text: '一段解读',
    createdAt: new Date().toISOString(),
  });
  await repo.close();
}

{
  const repo = new SqliteRepo(file);
  await repo.init();

  const got = await repo.getChart(chartRecord.id, 'u1');
  assert.ok(got, '重开数据库后应能读到记录');
  assert.equal(got!.chart.palaces.length, 12);
  assert.equal(got!.name, '测试');

  assert.equal(await repo.getChart(chartRecord.id, 'u2'), null, '其他用户不可见');

  const list = await repo.listCharts('u1', 10, 0);
  assert.equal(list.length, 1);

  const hit = await repo.findInterpretation('hash-1', 'love', 'mock-model', 'v1');
  assert.ok(hit, '缓存应可查到');
  assert.equal(hit!.text, '一段解读');
  assert.equal(await repo.findInterpretation('hash-1', 'career', 'mock-model', 'v1'), null);

  assert.equal(await repo.deleteChart(chartRecord.id, 'u2'), false, '他人不能删');
  assert.equal(await repo.deleteChart(chartRecord.id, 'u1'), true);
  assert.equal(await repo.getChart(chartRecord.id, 'u1'), null);

  await repo.close();
}

rmSync(dir, { recursive: true, force: true });
console.log('✓ M2 sqlite 仓储持久化回归通过');
