import type { ChartRecord, InterpretationRecord, Repo } from './types';

/** 测试用内存实现；不做持久化。 */
export class MemoryRepo implements Repo {
  readonly kind = 'memory' as const;
  private charts = new Map<string, ChartRecord>();
  private interpretations = new Map<string, InterpretationRecord>();

  async init(): Promise<void> {}

  async saveChart(record: ChartRecord): Promise<void> {
    this.charts.set(record.id, record);
  }

  async getChart(id: string, userId: string): Promise<ChartRecord | null> {
    const rec = this.charts.get(id);
    return rec && rec.userId === userId ? rec : null;
  }

  async listCharts(userId: string, limit: number, offset: number): Promise<ChartRecord[]> {
    return [...this.charts.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(offset, offset + limit);
  }

  async deleteChart(id: string, userId: string): Promise<boolean> {
    const rec = this.charts.get(id);
    if (!rec || rec.userId !== userId) return false;
    this.charts.delete(id);
    return true;
  }

  async findInterpretation(
    chartHash: string,
    topic: string,
    model: string,
    promptVersion: string,
  ): Promise<InterpretationRecord | null> {
    return this.interpretations.get(`${chartHash}|${topic}|${model}|${promptVersion}`) ?? null;
  }

  async saveInterpretation(record: InterpretationRecord): Promise<void> {
    this.interpretations.set(`${record.chartHash}|${record.topic}|${record.model}|${record.promptVersion}`, record);
  }

  async close(): Promise<void> {}
}
