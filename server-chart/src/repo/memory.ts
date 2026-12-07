import type { ChartRecord, GuideRecord, InterpretationRecord, Repo, ReviewRecord } from './types';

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

  private guides = new Map<string, GuideRecord>();
  private reviews: ReviewRecord[] = [];

  async saveGuide(record: GuideRecord): Promise<void> {
    this.guides.set(record.id, { ...record });
  }

  async getGuide(id: string, userId: string): Promise<GuideRecord | null> {
    const r = this.guides.get(id);
    return r && r.userId === userId ? { ...r } : null;
  }

  async listGuides(userId: string, limit: number, offset: number): Promise<GuideRecord[]> {
    return [...this.guides.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(offset, offset + limit)
      .map((r) => ({ ...r }));
  }

  async deleteGuide(id: string, userId: string): Promise<boolean> {
    const r = this.guides.get(id);
    if (!r || r.userId !== userId) return false;
    this.guides.delete(id);
    return true;
  }

  async saveGuideReview(record: ReviewRecord): Promise<void> {
    this.reviews.push({ ...record });
    const g = this.guides.get(record.guideId);
    if (g) {
      g.reviewedAt = record.reviewedAt;
      g.reviewResult = record.result;
    }
  }

  async listDueGuides(userId: string, before: string, limit: number): Promise<GuideRecord[]> {
    return [...this.guides.values()]
      .filter((r) => r.userId === userId && !r.reviewedAt && r.actionDueAt && r.actionDueAt <= before)
      .sort((a, b) => ((a.actionDueAt ?? '') < (b.actionDueAt ?? '') ? -1 : 1))
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }
}
