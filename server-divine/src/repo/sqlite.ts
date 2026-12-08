import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CastMethod, LiuyaoChart } from '../../lib/liuyao/types';
import type { DivineInterpretationRecord, DivineRecord, Repo } from './types';

type Row = Record<string, unknown>;

export class SqliteRepo implements Repo {
  readonly kind = 'sqlite' as const;
  private db: DatabaseSync;

  constructor(private readonly file: string) {
    mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
  }

  async init(): Promise<void> {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS divines (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        question TEXT NOT NULL,
        method TEXT NOT NULL,
        input_data TEXT NOT NULL,
        chart TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS divines_user_created ON divines (user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS divine_interpretations (
        id TEXT PRIMARY KEY,
        divine_hash TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_version TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE (divine_hash, model, prompt_version)
      );
    `);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  private toDivineRecord(row: Row): DivineRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      question: String(row.question),
      method: String(row.method) as CastMethod,
      inputData: JSON.parse(String(row.input_data)) as Record<string, unknown>,
      chart: JSON.parse(String(row.chart)) as LiuyaoChart,
      createdAt: String(row.created_at),
    };
  }

  async saveDivine(record: DivineRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO divines (id, user_id, question, method, input_data, chart, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.userId,
        record.question,
        record.method,
        JSON.stringify(record.inputData),
        JSON.stringify(record.chart),
        record.createdAt,
      );
  }

  async getDivine(id: string, userId: string): Promise<DivineRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM divines WHERE id = ? AND user_id = ?')
      .get(id, userId) as Row | undefined;
    return row ? this.toDivineRecord(row) : null;
  }

  async listDivines(userId: string, limit: number, offset: number): Promise<DivineRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM divines WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(userId, limit, offset) as Row[];
    return rows.map((r) => this.toDivineRecord(r));
  }

  async deleteDivine(id: string, userId: string): Promise<boolean> {
    const res = this.db
      .prepare('DELETE FROM divines WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }

  async getInterpretation(
    divineHash: string,
    model: string,
    promptVersion: string,
  ): Promise<DivineInterpretationRecord | null> {
    const row = this.db
      .prepare(
        `SELECT * FROM divine_interpretations
         WHERE divine_hash = ? AND model = ? AND prompt_version = ?`,
      )
      .get(divineHash, model, promptVersion) as Row | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      divineHash: String(row.divine_hash),
      model: String(row.model),
      promptVersion: String(row.prompt_version),
      text: String(row.text),
      createdAt: String(row.created_at),
    };
  }

  async saveInterpretation(record: DivineInterpretationRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO divine_interpretations (id, divine_hash, model, prompt_version, text, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (divine_hash, model, prompt_version)
         DO UPDATE SET text = excluded.text, created_at = excluded.created_at`,
      )
      .run(
        record.id,
        record.divineHash,
        record.model,
        record.promptVersion,
        record.text,
        record.createdAt,
      );
  }
}
