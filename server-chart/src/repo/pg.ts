import { Pool } from 'pg';
import type { ZiweiChart } from '../../lib/ziwei/types';
import type { ChartRecord, InterpretationRecord, Repo } from './types';

/** 生产实现：PostgreSQL。表结构见 db/schema.sql（init 时也会幂等建表）。 */
export class PgRepo implements Repo {
  readonly kind = 'pg' as const;
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 8 });
  }

  async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS charts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT,
        birth_input JSONB NOT NULL,
        chart JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS charts_user_created ON charts (user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS interpretations (
        id TEXT PRIMARY KEY,
        chart_hash TEXT NOT NULL,
        topic TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_version TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (chart_hash, topic, model, prompt_version)
      );
    `);
  }

  async saveChart(record: ChartRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO charts (id, user_id, name, birth_input, chart, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [record.id, record.userId, record.name ?? null, record.birthInput, record.chart, record.createdAt],
    );
  }

  private toRecord(row: Record<string, unknown>): ChartRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      name: row.name == null ? undefined : String(row.name),
      birthInput: row.birth_input as Record<string, unknown>,
      chart: row.chart as ZiweiChart,
      createdAt: new Date(row.created_at as string).toISOString(),
    };
  }

  async getChart(id: string, userId: string): Promise<ChartRecord | null> {
    const { rows } = await this.pool.query('SELECT * FROM charts WHERE id = $1 AND user_id = $2', [id, userId]);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async listCharts(userId: string, limit: number, offset: number): Promise<ChartRecord[]> {
    const { rows } = await this.pool.query(
      'SELECT * FROM charts WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset],
    );
    return rows.map((r) => this.toRecord(r));
  }

  async deleteChart(id: string, userId: string): Promise<boolean> {
    const { rowCount } = await this.pool.query('DELETE FROM charts WHERE id = $1 AND user_id = $2', [id, userId]);
    return (rowCount ?? 0) > 0;
  }

  async findInterpretation(
    chartHash: string,
    topic: string,
    model: string,
    promptVersion: string,
  ): Promise<InterpretationRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT * FROM interpretations
        WHERE chart_hash = $1 AND topic = $2 AND model = $3 AND prompt_version = $4`,
      [chartHash, topic, model, promptVersion],
    );
    if (!rows[0]) return null;
    return this.toInterpretation(rows[0]);
  }

  private toInterpretation(row: Record<string, unknown>): InterpretationRecord {
    return {
      id: String(row.id),
      chartHash: String(row.chart_hash),
      topic: String(row.topic),
      model: String(row.model),
      promptVersion: String(row.prompt_version),
      text: String(row.text),
      createdAt: new Date(row.created_at as string).toISOString(),
    };
  }

  async saveInterpretation(record: InterpretationRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO interpretations (id, chart_hash, topic, model, prompt_version, text, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (chart_hash, topic, model, prompt_version) DO NOTHING`,
      [record.id, record.chartHash, record.topic, record.model, record.promptVersion, record.text, record.createdAt],
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
