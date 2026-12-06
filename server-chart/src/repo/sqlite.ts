import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ZiweiChart } from '../../lib/ziwei/types';
import type { ChartRecord, GuideRecord, InterpretationRecord, Repo, ReviewRecord } from './types';

type Row = Record<string, unknown>;

/**
 * 开发/单机部署用的持久化实现（Node 24 内置 sqlite，无需额外服务）。
 * 生产切 PostgreSQL 时接口不变，见 pg.ts。
 */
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
      CREATE TABLE IF NOT EXISTS charts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT,
        birth_input TEXT NOT NULL,
        chart TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS charts_user_created ON charts (user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS interpretations (
        id TEXT PRIMARY KEY,
        chart_hash TEXT NOT NULL,
        topic TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_version TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL,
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
    this.db
      .prepare(
        `INSERT INTO charts (id, user_id, name, birth_input, chart, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.userId,
        record.name ?? null,
        JSON.stringify(record.birthInput),
        JSON.stringify(record.chart),
        record.createdAt,
      );
  }

  private toRecord(row: Row): ChartRecord {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      name: row.name == null ? undefined : String(row.name),
      birthInput: JSON.parse(String(row.birth_input)) as Record<string, unknown>,
      chart: JSON.parse(String(row.chart)) as ZiweiChart,
      createdAt: String(row.created_at),
    };
  }

  async getChart(id: string, userId: string): Promise<ChartRecord | null> {
    const row = this.db.prepare('SELECT * FROM charts WHERE id = ? AND user_id = ?').get(id, userId) as Row | undefined;
    return row ? this.toRecord(row) : null;
  }

  async listCharts(userId: string, limit: number, offset: number): Promise<ChartRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM charts WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(userId, limit, offset) as Row[];
    return rows.map((r) => this.toRecord(r));
  }

  async deleteChart(id: string, userId: string): Promise<boolean> {
    const res = this.db.prepare('DELETE FROM charts WHERE id = ? AND user_id = ?').run(id, userId);
    return Number(res.changes) > 0;
  }

  async findInterpretation(
    chartHash: string,
    topic: string,
    model: string,
    promptVersion: string,
  ): Promise<InterpretationRecord | null> {
    const row = this.db
      .prepare(
        `SELECT * FROM interpretations
          WHERE chart_hash = ? AND topic = ? AND model = ? AND prompt_version = ?`,
      )
      .get(chartHash, topic, model, promptVersion) as Row | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      chartHash: String(row.chart_hash),
      topic: String(row.topic),
      model: String(row.model),
      promptVersion: String(row.prompt_version),
      text: String(row.text),
      createdAt: String(row.created_at),
    };
  }

  async saveInterpretation(record: InterpretationRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO interpretations
           (id, chart_hash, topic, model, prompt_version, text, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.chartHash,
        record.topic,
        record.model,
        record.promptVersion,
        record.text,
        record.createdAt,
      );
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async saveGuide(record: GuideRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO guide_records
           (id, user_id, created_at, input_json, output_json, main_action,
            action_due_at, reviewed_at, review_result, chart_id, chart_hash,
            topic, prompt_version, model, cache_hit)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        record.id, record.userId, record.createdAt,
        record.inputJson, record.outputJson,
        record.mainAction ?? null, record.actionDueAt ?? null,
        record.reviewedAt ?? null, record.reviewResult ?? null,
        record.chartId ?? null, record.chartHash ?? null,
        record.topic ?? null, record.promptVersion, record.model,
        record.cacheHit ? 1 : 0,
      );
  }

  private toGuideRecord(row: Row): GuideRecord {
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
    const row = this.db
      .prepare('SELECT * FROM guide_records WHERE id = ? AND user_id = ?')
      .get(id, userId) as Row | undefined;
    return row ? this.toGuideRecord(row) : null;
  }

  async listGuides(userId: string, limit: number, offset: number): Promise<GuideRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM guide_records WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(userId, limit, offset) as Row[];
    return rows.map((r) => this.toGuideRecord(r));
  }

  async deleteGuide(id: string, userId: string): Promise<boolean> {
    const res = this.db
      .prepare('DELETE FROM guide_records WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return Number(res.changes) > 0;
  }

  async saveGuideReview(record: ReviewRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO guide_reviews (review_id, guide_id, result, note, reviewed_at)
         VALUES (?,?,?,?,?)`,
      )
      .run(record.reviewId, record.guideId, record.result, record.note ?? null, record.reviewedAt);
    this.db
      .prepare('UPDATE guide_records SET reviewed_at = ?, review_result = ? WHERE id = ?')
      .run(record.reviewedAt, record.result, record.guideId);
  }

  async listDueGuides(userId: string, before: string, limit: number): Promise<GuideRecord[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM guide_records
         WHERE user_id = ? AND reviewed_at IS NULL
           AND action_due_at IS NOT NULL AND action_due_at <= ?
         ORDER BY action_due_at ASC LIMIT ?`,
      )
      .all(userId, before, limit) as Row[];
    return rows.map((r) => this.toGuideRecord(r));
  }
}
