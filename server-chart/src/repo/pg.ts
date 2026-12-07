import { Pool } from 'pg';
import type { ZiweiChart } from '../../lib/ziwei/types';
import type { ChartRecord, GuideRecord, InterpretationRecord, Repo, ReviewRecord } from './types';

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
      CREATE TABLE IF NOT EXISTS guide_records (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        input_json TEXT NOT NULL,
        output_json TEXT NOT NULL,
        main_action TEXT,
        action_due_at TEXT,
        reviewed_at TEXT,
        review_result TEXT,
        chart_id TEXT,
        chart_hash TEXT,
        topic TEXT,
        prompt_version TEXT NOT NULL,
        model TEXT NOT NULL,
        cache_hit INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS guide_user_created ON guide_records (user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS guide_due ON guide_records (action_due_at) WHERE reviewed_at IS NULL;
      CREATE TABLE IF NOT EXISTS guide_reviews (
        review_id TEXT PRIMARY KEY,
        guide_id TEXT NOT NULL,
        result TEXT NOT NULL,
        note TEXT,
        reviewed_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS guide_reviews_guide ON guide_reviews (guide_id);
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

  async saveGuide(record: GuideRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO guide_records
         (id, user_id, created_at, input_json, output_json, main_action,
          action_due_at, reviewed_at, review_result, chart_id, chart_hash,
          topic, prompt_version, model, cache_hit)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        record.id, record.userId, record.createdAt,
        record.inputJson, record.outputJson,
        record.mainAction ?? null, record.actionDueAt ?? null,
        record.reviewedAt ?? null, record.reviewResult ?? null,
        record.chartId ?? null, record.chartHash ?? null,
        record.topic ?? null, record.promptVersion, record.model,
        record.cacheHit ? 1 : 0,
      ],
    );
  }

  private toGuideRecord(row: Record<string, unknown>): GuideRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      createdAt: String(row.created_at),
      inputJson: String(row.input_json),
      outputJson: String(row.output_json),
      mainAction: row.main_action == null ? undefined : String(row.main_action),
      actionDueAt: row.action_due_at == null ? undefined : String(row.action_due_at),
      reviewedAt: row.reviewed_at == null ? undefined : String(row.reviewed_at),
      reviewResult: (row.review_result ?? undefined) as GuideRecord['reviewResult'],
      chartId: row.chart_id == null ? undefined : String(row.chart_id),
      chartHash: row.chart_hash == null ? undefined : String(row.chart_hash),
      topic: row.topic == null ? undefined : String(row.topic),
      promptVersion: String(row.prompt_version),
      model: String(row.model),
      cacheHit: Number(row.cache_hit) === 1,
    };
  }

  async getGuide(id: string, userId: string): Promise<GuideRecord | null> {
    const res = await this.pool.query(
      'SELECT * FROM guide_records WHERE id = $1 AND user_id = $2',
      [id, userId],
    );
    return res.rows[0] ? this.toGuideRecord(res.rows[0]) : null;
  }

  async listGuides(userId: string, limit: number, offset: number): Promise<GuideRecord[]> {
    const res = await this.pool.query(
      'SELECT * FROM guide_records WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, limit, offset],
    );
    return res.rows.map((r) => this.toGuideRecord(r));
  }

  async deleteGuide(id: string, userId: string): Promise<boolean> {
    const res = await this.pool.query(
      'DELETE FROM guide_records WHERE id = $1 AND user_id = $2',
      [id, userId],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async saveGuideReview(record: ReviewRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO guide_reviews (review_id, guide_id, result, note, reviewed_at)
       VALUES ($1,$2,$3,$4,$5)`,
      [record.reviewId, record.guideId, record.result, record.note ?? null, record.reviewedAt],
    );
    await this.pool.query(
      'UPDATE guide_records SET reviewed_at = $1, review_result = $2 WHERE id = $3',
      [record.reviewedAt, record.result, record.guideId],
    );
  }

  async listDueGuides(userId: string, before: string, limit: number): Promise<GuideRecord[]> {
    const res = await this.pool.query(
      `SELECT * FROM guide_records
       WHERE user_id = $1 AND reviewed_at IS NULL
         AND action_due_at IS NOT NULL AND action_due_at <= $2
       ORDER BY action_due_at ASC LIMIT $3`,
      [userId, before, limit],
    );
    return res.rows.map((r) => this.toGuideRecord(r));
  }
}
