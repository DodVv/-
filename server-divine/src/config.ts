import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type LlmMode = 'mock' | 'deepseek';

/**
 * 读取 .env 文件；若指定 allowKeys，则只补充白名单内的键，
 * 避免沿用兄弟服务配置时意外覆盖本服务的端口或 sqlite 路径。
 */
export function loadDotEnv(
  file = resolve('.env'),
  targetEnv: NodeJS.ProcessEnv = process.env,
  allowKeys?: ReadonlySet<string>,
): void {
  if (!existsSync(file)) return;
  const text = readFileSync(file, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (allowKeys && !allowKeys.has(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in targetEnv)) targetEnv[key] = value;
  }
}

const SHARED_CHART_ENV_KEYS = new Set([
  'LLM_MODE',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_BASE_URL',
  'DEEPSEEK_MODEL',
  'LLM_MAX_TOKENS',
  'LLM_TEMPERATURE',
  'LLM_TIMEOUT_MS',
  'INTERPRET_CACHE',
  'DATABASE_URL',
]);

export function applyDefaultEnvFiles(targetEnv: NodeJS.ProcessEnv = process.env): void {
  const serviceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  // 1. 优先读取 server-divine 自身 .env
  loadDotEnv(resolve(serviceRoot, '.env'), targetEnv);
  // 2. 自动沿用排盘服务 server-chart/.env 的模型 API 与缓存配置
  loadDotEnv(resolve(serviceRoot, '../server-chart/.env'), targetEnv, SHARED_CHART_ENV_KEYS);
}


export interface LlmConfig {
  mode: LlmMode;
  apiKey?: string;
  baseUrl: string;
  model: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
}

export interface AppConfig {
  host: string;
  port: number;
  userIdHeader: string;
  sqlitePath: string;
  databaseUrl?: string;
  /** 未提供 x-user-id 时禁止持久化，避免所有匿名请求共用 anonymous 数据 */
  allowAnonymousSave: boolean;
  interpretCache: boolean;
  llm: LlmConfig;
  bodyLimit: number;
}

function intFromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
}

export function loadConfig(env?: NodeJS.ProcessEnv): AppConfig {
  if (!env) {
    applyDefaultEnvFiles();
    env = process.env;
  }
  const explicitMode = env.LLM_MODE;
  const mode: LlmMode =
    explicitMode === 'deepseek' || explicitMode === 'mock'
      ? explicitMode
      : env.DEEPSEEK_API_KEY
        ? 'deepseek'
        : 'mock';

  if (mode === 'deepseek' && !env.DEEPSEEK_API_KEY) {
    throw new Error('LLM_MODE=deepseek 时必须配置 DEEPSEEK_API_KEY');
  }

  return {
    host: env.HOST || '127.0.0.1',
    port: intFromEnv(env.PORT, 8788),
    userIdHeader: 'x-user-id',
    sqlitePath: resolve(env.SQLITE_PATH || 'data/server-divine.db'),
    databaseUrl: env.DATABASE_URL || undefined,
    allowAnonymousSave: env.ALLOW_ANONYMOUS_SAVE === '1',
    interpretCache: env.INTERPRET_CACHE !== '0',
    bodyLimit: intFromEnv(env.BODY_LIMIT, 512 * 1024),
    llm: {
      mode,
      apiKey: env.DEEPSEEK_API_KEY,
      baseUrl: env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
      model: env.DEEPSEEK_MODEL || 'deepseek-chat',
      maxTokens: intFromEnv(env.LLM_MAX_TOKENS, 900),
      temperature: Number.isFinite(Number(env.LLM_TEMPERATURE)) ? Number(env.LLM_TEMPERATURE) : 0.4,
      timeoutMs: intFromEnv(env.LLM_TIMEOUT_MS, 60_000),
    },
  };
}
