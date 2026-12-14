import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';

const script = readFileSync(new URL('../js/core/nextStep.js', import.meta.url), 'utf8');
const config = { userId: 'synthetic', mode: 'live', baseUrl: '' };

function load(rows = new Map()) {
  const window = { ZQK: {}, crypto: webcrypto };
  const localStorage = {
    get length() { return rows.size; },
    key: i => [...rows.keys()][i],
    getItem: k => rows.get(k) ?? null,
    setItem: (k, v) => rows.set(k, v),
    removeItem: k => rows.delete(k)
  };
  runInNewContext(script, { window, localStorage, location: { origin: 'http://localhost' }, URL, TextEncoder });
  return window.ZQK.NextStep;
}

test('只读不创建，重复保存按问策 ID 更新，完成后保留原建议', async () => {
  const rows = new Map();
  const steps = load(rows);
  await steps.selectIdentity(config);
  assert.equal(steps.read('a'), null);
  assert.equal(steps.latest(), null);
  assert.throws(() => steps.save('a', '原建议', 'result', '无对应行动'));
  assert.throws(() => steps.save('a', '原建议', 'step', '   '));
  assert.equal(rows.size, 0);
  steps.save('a', '原建议', 'step', '先核对');
  steps.save('a', '另一版建议', 'step', '先确认交付时间');
  assert.equal(rows.size, 1);
  const reopened = load(rows);
  await reopened.selectIdentity(config);
  assert.equal(reopened.latest().step, '先确认交付时间');
  reopened.save('a', '原建议', 'result', '已确认');
  assert.equal(reopened.latest(), null);
  assert.equal(steps.read('a').original, '原建议');
  assert.equal(steps.read('a').result, '已确认');
});

test('隔离身份、连接模式和后端，删除只影响当前用户', async () => {
  const rows = new Map();
  const steps = load(rows);
  await steps.selectIdentity(config);
  steps.save('a', '原建议', 'step', '核对');
  for (const change of [{ userId: 'other' }, { mode: 'mock' }, { baseUrl: 'http://localhost:8089' }, {token:'synthetic-only'}]) {
    await steps.selectIdentity({ ...config, ...change });
    assert.equal(steps.latest(), null);
    steps.save('a', '原建议', 'step', '其他');
    assert.ok(!JSON.stringify([...rows]).includes('synthetic-only'));
    steps.remove('a');
  }
  await steps.selectIdentity(config);
  assert.equal(steps.latest().step, '核对');
  steps.remove('a');
  assert.equal(rows.size, 0);
});
