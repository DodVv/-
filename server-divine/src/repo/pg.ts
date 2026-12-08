import pg from 'pg';
import type { CastMethod, LiuyaoChart } from '../../lib/liuyao/types';
import type { DivineInterpretationRecord, DivineRecord, Repo } from './types';

export class PgRepo implements Repo {
  readonly kind = 'postgres' as const;
  private pool: pg.Pool;

  constructor(databaseUrl: string) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS divines (
        id         TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL,
        question   TEXT NOT NULL,
        method     TEXT NOT NULL,
        input_data JSONB NOT NULL,
        chart      JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS divines_user_created ON divines (user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS divine_interpretations (
        id             TEXT PRIMARY KEY,
        divine_hash    TEXT NOT NULL,
        model          TEXT NOT NULL,
        prompt_version TEXT NOT NULL,
        text           TEXT NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (divine_hash, model, prompt_version)
      );
    `);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private toDivineRecord(row: Record<string, unknown>): DivineRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      question: String(row.question),
      method: String(row.method) as CastMethod,
      inputData: row.input_data as Record<string, unknown>,
      chart: row.chart as LiuyaoChart,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  async saveDivine(record: DivineRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO divines (id, user_id, question, method, input_data, chart, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
      [
        record.id,
        record.userId,
        record.question,
        record.method,
        JSON.stringify(record.inputData),
        JSON.stringify(record.chart),
        record.createdAt,
      ],
    );
  }

  async getDivine(id: string, userId: string): Promise<DivineRecord | null> {
    const res = await this.pool.query('SELECT * FROM divines WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);
    return res.rows[0] ? this.toDivineRecord(res.rows[0]) : null;
  }

  async listDivines(userId: string, limit: number, offset: number): Promise<DivineRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM divines WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset],
    );
    return res.rows.map((r) => this.toDivineRecord(r));
  }

  async deleteDivine(id: string, userId: string): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM divines WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  async getInterpretation(
    divineHash: string,
    model: string,
    promptVersion: string,
  ): Promise<DivineInterpretationRecord | null> {
    const res = await this.pool.query(
      `SELECT * FROM divine_interpretations
       WHERE divine_hash = $1 AND model = $2 AND prompt_version = $3`,
      [divineHash, model, promptVersion],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: String(row.id),
      divineHash: String(row.divine_hash),
      model: String(row.model),
      promptVersion: String(row.prompt_version),
      text: String(row.text),
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  async saveInterpretation(record: DivineInterpretationRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO divine_interpretations (id, divine_hash, model, prompt_version, text, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (divine_hash, model, prompt_version)
       DO UPDATE SET text = EXCLUDED.text, created_at = EXCLUDED.created_at`,
      [
        record.id,
        record.divineHash,
        record.model,
        record.promptVersion,
        record.text,
        record.createdAt,
      ],
    );
  }
}
