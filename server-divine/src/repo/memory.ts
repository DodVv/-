import type { DivineInterpretationRecord, DivineRecord, Repo } from './types';

export class MemoryRepo implements Repo {
  readonly kind = 'memory' as const;
  private divines = new Map<string, DivineRecord>();
  private interpretations = new Map<string, DivineInterpretationRecord>();

  async init(): Promise<void> {}
  async close(): Promise<void> {}

  private interpKey(hash: string, model: string, promptVersion: string): string {
    return `${hash}:${model}:${promptVersion}`;
  }

  async saveDivine(record: DivineRecord): Promise<void> {
    this.divines.set(record.id, { ...record });
  }

  async getDivine(id: string, userId: string): Promise<DivineRecord | null> {
    const r = this.divines.get(id);
    return r && r.userId === userId ? { ...r } : null;
  }

  async listDivines(userId: string, limit: number, offset: number): Promise<DivineRecord[]> {
    return [...this.divines.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(offset, offset + limit);
  }

  async deleteDivine(id: string, userId: string): Promise<boolean> {
    const r = this.divines.get(id);
    if (!r || r.userId !== userId) return false;
    this.divines.delete(id);
    return true;
  }

  async getInterpretation(
    divineHash: string,
    model: string,
    promptVersion: string,
  ): Promise<DivineInterpretationRecord | null> {
    return this.interpretations.get(this.interpKey(divineHash, model, promptVersion)) ?? null;
  }

  async saveInterpretation(record: DivineInterpretationRecord): Promise<void> {
    this.interpretations.set(
      this.interpKey(record.divineHash, record.model, record.promptVersion),
      { ...record },
    );
  }
}
