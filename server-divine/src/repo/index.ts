import type { AppConfig } from '../config';
import { PgRepo } from './pg';
import { SqliteRepo } from './sqlite';
import type { Repo } from './types';

export function createRepo(config: AppConfig): Repo {
  return config.databaseUrl ? new PgRepo(config.databaseUrl) : new SqliteRepo(config.sqlitePath);
}

export type { Repo, DivineRecord, DivineInterpretationRecord } from './types';
