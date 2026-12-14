/**
 * 行动引导分支 —— 类型定义
 *
 * 放进 server-chart/src/services/guide-types.ts
 *
 * 命名风格与现有代码一致（camelCase）；枚举值用 kebab-case（对齐 leapMonth: 'next-month'）。
 * 13 主题直接复用 interpret-service 的 TOPIC_LABEL 推导，不自建第二套。
 */

import type { TopicKey } from '../../lib/ziwei/db-analysis';

/**
 * 13 主题 key，直接复用命理侧的 TopicKey。
 * 不自建第二套枚举，避免与 TOPIC_LABEL 漂移。
 */
export type GuideTopic = TopicKey;

export type GuideBranch = 'chart' | 'divine';
export type Confidence = 'low' | 'medium' | 'high';
export type ContradictionNature = 'antagonistic' | 'non-antagonistic';
export type Effort = 'low' | 'medium' | 'high';
export type Horizon = 'today' | 'week' | 'month';
export type GuideMode = 'rule-only' | 'llm' | 'llm-degraded';
export type ReviewResult = 'done' | 'partial' | 'not-done';
export type FactSource = 'user-stated' | 'system-derived';
export type Mood = 'calm' | 'anxious' | 'low' | 'eager' | 'unknown';

//#region 请求

export interface HypothesisSource {
  endpoint?: string;
  /** /api/chart/interpret 返回的是 chartHash，不是 chartId */
  chartHash?: string;
  divineHash?: string;
  mode?: 'llm' | 'rule-only';
  promptVersion?: string;
  model?: string;
}

export interface StructuredHint {
  mingGongBranch?: number;
  wuxingJuName?: string;
  mainStars?: string[];
  patterns?: string[];
  hexagram?: string;
  benGuaName?: string;
  bianGuaName?: string | null;
  shiPosition?: number;
  yingPosition?: number;
  movingPositions?: number[];
}

export interface DivinationHypothesis {
  branch: GuideBranch;
  topic?: GuideTopic;
  /** interpret 返回的 text 原文，禁止转述 */
  statement: string;
  confidence?: Confidence;
  source?: HypothesisSource;
  structuredHint?: StructuredHint;
}

export interface HistoryItem {
  guideId: string;
  mainAction: string;
  reviewResult: ReviewResult;
  observation?: string;
}

export interface GuideContext {
  userId: string;
  locale?: string;
  mood?: Mood;
  /** 由前端补传（/api/chart 响应里有，/api/chart/interpret 里没有），用于依据回链 */
  chartId?: string;
  historySummary?: HistoryItem[];
}

export interface GuideOptions {
  /** 仅服务端内部控制；外部 schema 不接受该字段 */
  save?: boolean;
  mode?: 'auto' | 'rule-only' | 'llm';
  horizon?: Horizon;
  refresh?: boolean;
}

export const CONFIRMATION_STATES = ['unknown', 'silent', 'denied', 'conflict', 'confirmed'] as const;
type ConfirmationState = typeof CONFIRMATION_STATES[number];

export interface GuideRequest {
  /** 用户对本次操作的声明，仅随请求快照保存，不发送给模型。 */
  actionConfirmation?: {
    kind: 'photo' | 'podcast' | 'change';
    permission: ConfirmationState;
    slot?: ConfirmationState;
  };
  divinationHypothesis?: DivinationHypothesis;
  userQuestion?: string;
  context: GuideContext;
  options?: GuideOptions;
}

//#endregion

//#region 响应

export interface FactItem {
  text: string;
  source: FactSource;
}

export interface InferenceItem {
  text: string;
  reasoning: string;
}

export interface UnknownItem {
  text: string;
  whyItMatters: string;
}

export interface EvidenceLedger {
  verifiedFacts: FactItem[];
  inferences: InferenceItem[];
  unknowns: UnknownItem[];
}

export interface ContradictionPair {
  a: string;
  b: string;
  isPrincipal?: boolean;
}

export interface PrincipalContradiction {
  statement: string;
  /** 必须说明：解决它是否使其他矛盾缓解（因果检验） */
  why: string;
  dominantSide?: string;
}

export interface Contradiction {
  pairs: ContradictionPair[];
  principal: PrincipalContradiction;
  nature: ContradictionNature;
}

export interface GuideAnalysis {
  /** 一句话复述「我理解的你要解决的事」，供用户校准 */
  restatement: string;
  evidenceLedger: EvidenceLedger;
  contradiction: Contradiction;
  confidence: Confidence;
}

export interface MainAction {
  what: string;
  why: string;
  when: string;
  /** 必须可观察、可判定；禁止「感觉好一些」 */
  successCriteria: string;
  effort: Effort;
}

export interface DeferredItem {
  item: string;
  reason: string;
}

export interface ActionPlan {
  mainAction: MainAction;
  deferred: DeferredItem[];
  /** 什么情况下停止/放弃，必填 */
  stopCondition: string;
  actionDueAt?: string;
  nextReviewAt?: string;
}

export interface Tradeoff {
  a: string;
  b: string;
  currentEmphasis: 'a' | 'b' | 'balanced';
  floor?: string;
}

export interface SafetyInfo {
  disclaimer: string;
  blockedTopics: string[];
  /** 必须为 true 才可返回 */
  absoluteWordingFree: boolean;
}

/** 结果页「方法论说明」折叠区的一条，禁止单独展示 text（必须与 explain 成对） */
export interface MethodologyNote {
  citationId: string;
  text: string;
  work: string;
  year: string;
  url: string;
  explain: string;
  context: string;
}

export interface GuideMeta {
  actionCheck?: 'verify' | 'pause' | 'confirmed';
  mode: GuideMode;
  promptVersion: string;
  model: string;
  cacheHit: boolean;
  methodologyIds?: string[];
  elapsedMs: number;
}

export interface GuideResponse {
  /** 仅详情返回，来自该记录的输入快照。 */
  originalQuestion?: string;
  /** 未持久化的匿名响应为 null */
  guideId: string | null;
  createdAt: string;
  divinationReference?: DivinationHypothesis;
  analysis: GuideAnalysis;
  actionPlan: ActionPlan;
  tradeoffs?: Tradeoff[];
  /** 方法论说明：唯一允许出现经典原文的字段，最多 2 条 */
  methodologyNotes?: MethodologyNote[];
  safety: SafetyInfo;
  meta: GuideMeta;
}

//#endregion

//#region 持久化

export interface GuideRecord {
  id: string;
  userId: string;
  createdAt: string;
  /** 完整请求快照 */
  inputJson: string;
  /** 完整响应快照 */
  outputJson: string;
  mainAction?: string;
  actionDueAt?: string;
  reviewedAt?: string;
  reviewResult?: ReviewResult;
  /** 依据回链用（前端传入） */
  chartId?: string;
  /** 与命理侧核对同一张盘用（interpret 响应给出） */
  chartHash?: string;
  topic?: string;
  promptVersion: string;
  model: string;
  cacheHit: boolean;
}

export interface ReviewInput {
  guideId: string;
  result: ReviewResult;
  note?: string;
  completedAt?: string;
}

export interface ReviewResult_ {
  ok: boolean;
  reviewId: string;
  nextSuggestion?: string;
  followup?: HistoryItem;
}

//#endregion
