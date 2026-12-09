import { buildApp } from '../src/app';
import { loadConfig, type AppConfig } from '../src/config';
import { MemoryRepo } from '../src/repo/memory';
import { createLlm } from '../src/services/llm';

/** 测试用 app：内存库 + mock 模型，不碰网络和磁盘。 */
export function makeTestApp(overrides: Partial<AppConfig> = {}) {
  const config: AppConfig = { ...loadConfig({} as NodeJS.ProcessEnv), interpretCache: true, allowAnonymousSave: true, ...overrides };
  const repo = new MemoryRepo();
  const llm = createLlm(config.llm);
  const app = buildApp({ config, repo, llm });
  return { app, repo, config, llm };
}

/** 一张可复用的合法出生输入。 */
export const SAMPLE_BIRTH = {
  name: '测试',
  gender: 'male',
  year: 1990,
  month: 6,
  day: 15,
  clockHour: 14,
  clockMinute: 30,
  longitude: 116.4,
} as const;
