import type { ZiweiChart } from '../../lib/ziwei/types';

export interface ChartRecord {
  id: string;
  userId: string;
  name?: string;
  /** 用户原始输入（不含 chart），便于回放与排错 */
  birthInput: Record<string, unknown>;
  chart: ZiweiChart;
  /** ISO 8601 */
  createdAt: string;
}

export interface InterpretationRecord {
  id: string;
  chartHash: string;
  topic: string;
  model: string;
  promptVersion: string;
  text: string;
  createdAt: string;
}

export interface ReviewRecord {
  guideId: string;
  reviewId: string;
  result: 'done' | 'partial' | 'not-done';
  note?: string;
  reviewedAt: string;
}

export interface GuideRecord {
  id: string;
  userId: string;
  createdAt: string;
  inputJson: string;
  outputJson: string;
  mainAction?: string;
  actionDueAt?: string;
  reviewedAt?: string;
  reviewResult?: 'done' | 'partial' | 'not-done';
  chartId?: string;
  chartHash?: string;
  topic?: string;
  promptVersion: string;
  model: string;
  cacheHit: boolean;
}

export type RepoKind = 'memory' | 'sqlite' | 'pg';

export interface Repo {
  readonly kind: RepoKind;
  init(): Promise<void>;
  saveChart(record: ChartRecord): Promise<void>;
  getChart(id: string, userId: string): Promise<ChartRecord | null>;
  listCharts(userId: string, limit: number, offset: number): Promise<ChartRecord[]>;
  deleteChart(id: string, userId: string): Promise<boolean>;
  findInterpretation(
    chartHash: string,
    topic: string,
    model: string,
    promptVersion: string,
  ): Promise<InterpretationRecord | null>;
  saveInterpretation(record: InterpretationRecord): Promise<void>;
  // ---- 行动引导（guide_records）----
  saveGuide(record: GuideRecord): Promise<void>;
  getGuide(id: string, userId: string): Promise<GuideRecord | null>;
  listGuides(userId: string, limit: number, offset: number): Promise<GuideRecord[]>;
  deleteGuide(id: string, userId: string): Promise<boolean>;
  saveGuideReview(record: ReviewRecord): Promise<void>;
  listDueGuides(userId: string, before: string, limit: number): Promise<GuideRecord[]>;
  close(): Promise<void>;
}
