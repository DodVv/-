import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type LlmMode = 'mock' | 'deepseek';
export type VisionMode = 'mock' | 'openai';

/**
 * 读取工作目录下的 .env（不存在就跳过）。
 * 只补未设置的键，不覆盖进程环境变量；不引入 dotenv 依赖。
 */
function loadDotEnv(file = resolve('.env')): void {
  if (!existsSync(file)) return;
  const text = readFileSync(file, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadDotEnv();

export interface LlmConfig {
  mode: LlmMode;
  apiKey?: string;
  baseUrl: string;
  model: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
}

export interface VisionConfig {
  mode: VisionMode;
  apiKey?: string;
  baseUrl: string;
  model: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  maxImageBytes: number;
}

export interface AppConfig {
  host: string;
  port: number;
  /** 记录归属的用户标识请求头；M2 未做登录，缺省为 anonymous */
  userIdHeader: string;
  /** sqlite 文件路径（DATABASE_URL 未配置时的开发默认） */
  sqlitePath: string;
  /** 生产库；配置后优先使用 PostgreSQL */
  databaseUrl?: string;
  /** 未提供 x-user-id 时禁止持久化，避免所有匿名请求共用 anonymous 数据 */
  allowAnonymousSave: boolean;
  /** 解读结果缓存开关 */
  interpretCache: boolean;
  llm: LlmConfig;
  vision: VisionConfig;
  /** 请求体上限（字节） */
  bodyLimit: number;
}

function intFromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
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

  const llmTemperature = Number.isFinite(Number(env.LLM_TEMPERATURE)) ? Number(env.LLM_TEMPERATURE) : 0.7;
  const deepseekVision = env.VISION_MODE === 'deepseek';
  const visionApiKey = (deepseekVision ? env.DEEPSEEK_API_KEY : env.VISION_API_KEY) || undefined;
  const visionMode: VisionMode =
    env.VISION_MODE === 'mock'
      ? 'mock'
      : (env.VISION_MODE === 'openai' || deepseekVision)
        ? 'openai'
        : visionApiKey
          ? 'openai'
          : 'mock';
  const visionTemperature = Number.isFinite(Number(env.VISION_TEMPERATURE)) ? Number(env.VISION_TEMPERATURE) : 0.4;

  return {
    host: env.HOST || '127.0.0.1',
    port: intFromEnv(env.PORT, 8787),
    userIdHeader: 'x-user-id',
    sqlitePath: resolve(env.SQLITE_PATH || 'data/server-chart.db'),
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
      temperature: llmTemperature,
      timeoutMs: intFromEnv(env.LLM_TIMEOUT_MS, 60_000),
    },
    vision: {
      mode: visionMode,
      apiKey: visionApiKey,
      baseUrl: deepseekVision ? 'https://api.deepseek.com' : env.VISION_BASE_URL || 'https://api.openai.com/v1',
      model: deepseekVision ? 'deepseek-flash' : env.VISION_MODEL || 'gpt-4o-mini',
      maxTokens: intFromEnv(env.VISION_MAX_TOKENS, 1200),
      temperature: visionTemperature,
      timeoutMs: intFromEnv(env.VISION_TIMEOUT_MS, 60_000),
      maxImageBytes: intFromEnv(env.VISION_MAX_IMAGE_BYTES, 4 * 1024 * 1024),
    },
  };
}
