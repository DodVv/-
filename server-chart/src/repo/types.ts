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
  close(): Promise<void>;
}
