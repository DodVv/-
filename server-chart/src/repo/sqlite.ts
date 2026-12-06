import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ZiweiChart } from '../../lib/ziwei/types';
import type { ChartRecord, InterpretationRecord, Repo } from './types';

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
}
