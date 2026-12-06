import type { AppConfig } from '../config';
import { PgRepo } from './pg';
import { SqliteRepo } from './sqlite';
import type { Repo } from './types';

/** 配置了 DATABASE_URL 走 PostgreSQL，否则用本地 sqlite（开发默认）。 */
export function createRepo(config: AppConfig): Repo {
  return config.databaseUrl ? new PgRepo(config.databaseUrl) : new SqliteRepo(config.sqlitePath);
}

export { MemoryRepo } from './memory';
export type { ChartRecord, InterpretationRecord, Repo } from './types';
