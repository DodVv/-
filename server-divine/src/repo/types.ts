import type { CastMethod, LiuyaoChart } from '../../lib/liuyao/types';

export interface DivineRecord {
  id: string;
  userId: string;
  question: string;
  method: CastMethod;
  inputData: Record<string, unknown>;
  chart: LiuyaoChart;
  createdAt: string;
}

export interface DivineInterpretationRecord {
  id: string;
  divineHash: string;
  model: string;
  promptVersion: string;
  text: string;
  createdAt: string;
}

export interface Repo {
  readonly kind: 'memory' | 'sqlite' | 'postgres';
  init(): Promise<void>;
  close(): Promise<void>;

  saveDivine(record: DivineRecord): Promise<void>;
  getDivine(id: string, userId: string): Promise<DivineRecord | null>;
  listDivines(userId: string, limit: number, offset: number): Promise<DivineRecord[]>;
  deleteDivine(id: string, userId: string): Promise<boolean>;

  getInterpretation(
    divineHash: string,
    model: string,
    promptVersion: string,
  ): Promise<DivineInterpretationRecord | null>;
  saveInterpretation(record: DivineInterpretationRecord): Promise<void>;
}
