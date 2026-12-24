/**
 * 行动引导 —— 核心服务（七步流程）
 *
 * 放进 server-chart/src/services/guide-service.ts
 *
 * 与现有 interpret-service 的关系：
 *  - 同用 LlmClient、同用 Repo 抽象、同样的 promptVersion 管理方式
 *  - 但**不做内容缓存**（行动建议与当下处境强相关，同盘不同问法应不同结论）
 *
 * 降级策略（与开发计划 4.2.1 一致）：
 *  LLM 失败 → 在总时限内重试一次 → 仍失败则返回规则版（HTTP 200）
 */

import { randomUUID } from 'node:crypto';
import type { AppConfig } from '../config';
import { BadRequestError, UpstreamError } from '../errors';
import type { Repo } from '../repo/types';
import type { LlmClient } from '../services/llm';
import type {
  GuideRecord,
  GuideRequest,
  GuideResponse,
  GuideMode,
  ReviewInput,
  ReviewResult_,
} from './types';
import { checkAction, checkedRecord, readGuideInput } from './confirmation';
import { buildRuleOnlyGuide } from './rule';
import { applyNonBlockingFixes, hasBlocking, validateGuide } from './validate';
import { buildGuidePrompt } from './prompt';
import { buildMethodologyNotes } from './methodology';
import { selectMethodologies, signalsFromRequest } from './knowledge/select';
import { guideSchedule } from './schedule';

export const GUIDE_PROMPT_VERSION = 'guide-v7';

/** 默认免责声明（管理端未配置时兜底） */
export const DEFAULT_DISCLAIMER =
  '本内容为传统术数文化的科普与算法演示，不构成任何决策建议。';

/** 敏感词（与命理侧共用同一份词库；此处为内置兜底） */
const BLOCKED_TERMS = [
  '确诊', '癌症', '吃什么药', '手术', '自杀', '自残',
  '股票代码', '买入', '抄底', '贷款', '赌博', '起诉', '离婚判决',
];

export interface GuideDeps {
  repo: Repo;
  llm: LlmClient;
  config: AppConfig;
}

/** 校验新版交接内容的一致性。旧客户端仍可传普通假说。 */
function checkDivineReference(hypothesis: GuideRequest['divinationHypothesis']): void {
  const source = hypothesis?.source;
  const hint = hypothesis?.structuredHint;
  if (!source?.divineHash && !source?.mode && !hint?.benGuaName && hint?.movingPositions === undefined
    && hint?.bianGuaName === undefined && hint?.shiPosition === undefined && hint?.yingPosition === undefined) return;
  if (hypothesis?.branch !== 'divine' || source?.endpoint !== '/api/divine/interpret'
    || !source.divineHash || !source.promptVersion?.trim() || !source.model?.trim() || !source.mode
    || !hint?.benGuaName || hint.bianGuaName === undefined || !hint.shiPosition || !hint.yingPosition
    || !hint.movingPositions || Math.abs(hint.shiPosition - hint.yingPosition) !== 3) {
    throw new BadRequestError('INVALID_DIVINE_REFERENCE', '六爻交接来源或卦象字段不完整');
  }

  const { benGuaName, bianGuaName, shiPosition, yingPosition, movingPositions } = hint;
  const hexagram = bianGuaName ? `${benGuaName}之${bianGuaName}` : benGuaName;
  const movement = movingPositions.length ? `动爻第${movingPositions.join('、')}爻` : '六爻皆静';
  const summary = `本卦${benGuaName}，${bianGuaName ? `变卦${bianGuaName}` : '无变卦'}，${movement}，世爻第${shiPosition}爻，应爻第${yingPosition}爻。仅作传统文化假说参考。`;
  if (hint.hexagram !== hexagram || Boolean(bianGuaName) !== Boolean(movingPositions.length)
    || bianGuaName === benGuaName || hypothesis.statement !== summary) {
    throw new BadRequestError('INVALID_DIVINE_REFERENCE', '六爻交接摘要和结构化卦象不一致');
  }
}

/** 输入净化与拒绝（步骤 1 的前置） */
export function screenInput(req: GuideRequest): void {
  checkDivineReference(req.divinationHypothesis);
  const q = req.userQuestion?.trim() ?? '';
  const h = req.divinationHypothesis?.statement?.trim() ?? '';

  if (!q && !h) {
    throw new BadRequestError('GUIDE_NO_INPUT', 'divinationHypothesis 与 userQuestion 至少提供一个');
  }

  if (q.length > 200) {
    throw new BadRequestError('GUIDE_QUESTION_TOO_LONG', `问题最多 200 字，当前 ${q.length} 字`);
  }

  if (q && q.length < 6 && !h) {
    throw new BadRequestError(
      'GUIDE_INPUT_TOO_VAGUE',
      '问题过于笼统，请补充一件具体的事',
      { hint: '例如：把「我最近不顺」改成「我这周被领导否了两次方案」' },
    );
  }

  const joined = [q, h, ...(req.context.historySummary?.flatMap((item) => [item.mainAction, item.observation ?? '']) ?? [])].join('\n');
  const blocked = BLOCKED_TERMS.filter((t) => joined.includes(t));
  if (blocked.length > 0) {
    // 注意：不把命中词回显给用户，避免二次刺激；只给类别提示
    throw new BadRequestError(
      'GUIDE_BLOCKED_TOPIC',
      '这个问题涉及医疗、投资或法律等专业领域，本应用不提供此类建议，建议咨询专业人士',
      { count: blocked.length },
    );
  }
}

/** 尝试用模型生成一次，失败抛错由上层捕获 */
async function tryLlm(
  req: GuideRequest,
  deps: GuideDeps,
  timeoutMs: number,
  correction?: string,
): Promise<GuideResponse> {
  const { llm, config } = deps;
  const prompt = buildGuidePrompt(req);

  const completion = await llm.complete(
    [
      { role: 'system', content: prompt.system },
      { role: 'user', content: correction ? `${prompt.user}\n\n上一次输出未通过检查，请重新生成：${correction}` : prompt.user },
    ],
    {
      // 行动引导输出比解读更长，但仍设上限
      maxTokens: Math.min(config.llm.maxTokens * 2, 2000),
      // 低温度：要稳定结构，不要文采
      temperature: 0.3,
      timeoutMs,
    },
  );

  const parsed = parseGuideJson(completion.text);
  return {
    analysis: parsed.analysis,
    actionPlan: parsed.actionPlan,
    tradeoffs: parsed.tradeoffs,
    guideId: randomUUID(),
    createdAt: new Date().toISOString(),
    safety: {
      blockedTopics: parsed.safety?.blockedTopics,
      absoluteWordingFree: parsed.safety?.absoluteWordingFree,
      disclaimer: DEFAULT_DISCLAIMER,
    },
    meta: {
      mode: 'llm',
      promptVersion: GUIDE_PROMPT_VERSION,
      model: completion.model,
      cacheHit: false,
      elapsedMs: 0,
    },
  };
}

/**
 * 解析模型返回的 JSON。
 * 模型偶尔会包 ```json 围栏或加前后说明，这里做容错提取。
 */
export function parseGuideJson(text: string): GuideResponse {
  let s = text.trim();

  // 去 markdown 围栏
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(s);
  if (fence) s = fence[1].trim();

  // 退一步：截取第一个 { 到最后一个 }
  if (!s.startsWith('{')) {
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
  }

  let obj: unknown;
  try {
    obj = JSON.parse(s);
  } catch (err) {
    throw new UpstreamError('GUIDE_OUTPUT_INVALID', '模型输出不是合法 JSON', {
      reason: 'invalid-json',
    });
  }

  return obj as GuideResponse;
}

/**
 * 步骤 6：生成 + 校验 + 重试 + 降级。
 * 返回的响应保证：结构完整、通过 R1–R5/R8（blocking 项）。
 */
async function generateWithFallback(
  req: GuideRequest,
  deps: GuideDeps,
): Promise<{ res: GuideResponse; mode: GuideMode }> {
  const wanted = req.options?.mode ?? 'auto';
  const start = Date.now();

  // 显式要求规则版，或模型不可用
  if (wanted === 'rule-only' || deps.llm.mode === 'mock') {
    const res = buildRuleOnlyGuide(req, {
      promptVersion: GUIDE_PROMPT_VERSION,
      model: 'rule-only',
      elapsedMs: Date.now() - start,
    });
    return { res, mode: 'rule-only' };
  }

  let failure = '模型不可用';
  let correction: string | undefined;
  const deadline = start + 40_000;

  // 最多尝试 2 次（初次 + 1 次重写）
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const remaining = deadline - Date.now();
      if (remaining < 1_000) break;
      const candidate = await tryLlm(req, deps, Math.min(19_000, remaining), correction);
      const violations = validateGuide(candidate, req);

      if (!hasBlocking(violations)) {
        const fixed = applyNonBlockingFixes(candidate);
        fixed.meta.elapsedMs = Date.now() - start;
        return { res: fixed, mode: 'llm' };
      }

      const blocked = violations.filter((v) => v.blocking);
      failure = blocked.map((v) => v.rule).join(', ');
      correction = blocked.map((v) => v.rule === 'STRUCTURE' ? v.message : v.rule === 'FACT_SOURCE' || v.rule === 'S4'
        ? '事实栏只允许逐字复制可引用的用户陈述' : `重新检查规则 ${v.rule}`).join('；');
      // 阻断项存在 → 再试一次（模型重写）
    } catch (err) {
      failure = err instanceof UpstreamError ? err.code : 'INVALID_RESPONSE';
      correction = '返回完整的 JSON 对象，所有必填字段均应符合类型和格式要求';
    }
  }

  // 重试仍失败 → 降级规则版，HTTP 仍 200
  const res = buildRuleOnlyGuide(req, {
    promptVersion: GUIDE_PROMPT_VERSION,
    model: 'rule-only',
    elapsedMs: Date.now() - start,
  });
  res.meta.mode = 'llm-degraded';
  res.safety.disclaimer =
    '本次因服务波动使用了简化模式，仅提供结构化思路，不构成任何决策建议。';
  // 失败原因写服务端日志，不进响应体（避免把内部错误暴露给用户）
  console.warn(`[guide] LLM 降级为规则版：${failure}`);
  return { res, mode: 'llm-degraded' };
}

/** 主入口：生成行动引导并落库 */
export async function guide(
  req: GuideRequest,
  deps: GuideDeps,
): Promise<GuideResponse> {
  screenInput(req);

  const generated = await generateWithFallback(req, deps);
  const res = checkAction(req, generated.res);
  const reference = req.divinationHypothesis;
  // 仅携带本次输入中的参考材料，不采信生成内容自行附加的来源。
  if (reference?.source?.divineHash
    || (reference?.branch === 'chart' && reference.source?.endpoint === '/api/chart/interpret')
    || (reference?.branch === 'divine' && reference.source?.endpoint === '/api/divine/meihua')) {
    res.divinationReference = reference;
  } else {
    delete res.divinationReference;
  }

  // 方法论说明：服务端生成而非模型生成，保证可复现且不受模型漂移影响。
  // 只返回 surface === 'explain' 的条目，且每条都带 relevance（05 文档 R2）。
  const methodology = selectMethodologies(signalsFromRequest(req));
  res.meta.methodologyIds = methodology.map((method) => method.key);
  res.methodologyNotes = buildMethodologyNotes(req, undefined, methodology);

  if (res.meta.mode === 'llm') {
    const schedule = guideSchedule(new Date(res.createdAt), req.options?.horizon);
    res.actionPlan = { ...res.actionPlan, ...schedule };
  }

  if (req.options?.save === false) return { ...res, guideId: null };

  const record: GuideRecord = {
    // 所有生成器都会提供 ID；匿名分支已在上方返回，故此处必为字符串。
    id: res.guideId!,
    userId: req.context.userId,
    createdAt: res.createdAt,
    inputJson: JSON.stringify(req),
    outputJson: JSON.stringify(res),
    mainAction: res.actionPlan.mainAction.what,
    actionDueAt: res.actionPlan.actionDueAt,
    chartId: req.context.chartId,
    chartHash: req.divinationHypothesis?.source?.chartHash,
    topic: req.divinationHypothesis?.topic ? String(req.divinationHypothesis.topic) : undefined,
    promptVersion: res.meta.promptVersion,
    model: res.meta.model,
    cacheHit: res.meta.cacheHit,
  };
  await deps.repo.saveGuide(record);

  return res;
}

/** 读取单条 */
export async function getGuide(
  id: string,
  userId: string,
  deps: Pick<GuideDeps, 'repo'>,
): Promise<GuideResponse | null> {
  const rec = await deps.repo.getGuide(id, userId);
  if (!rec) return null;
  const response = JSON.parse(checkedRecord(rec).outputJson) as GuideResponse;
  const original = readGuideInput(rec)?.userQuestion;
  if (typeof original === 'string' && original.trim()) response.originalQuestion = original;
  else delete response.originalQuestion;
  return response;
}

/** 历史列表 */
export async function listGuides(
  userId: string,
  limit: number,
  offset: number,
  deps: Pick<GuideDeps, 'repo'>,
): Promise<GuideRecord[]> {
  return (await deps.repo.listGuides(userId, limit, offset)).map(checkedRecord);
}

/** 删除 */
export async function deleteGuide(
  id: string,
  userId: string,
  deps: Pick<GuideDeps, 'repo'>,
): Promise<boolean> {
  return deps.repo.deleteGuide(id, userId);
}

/** 复盘：把结果写回，并给出下一步提示（H5） */
export async function reviewGuide(
  input: ReviewInput,
  userId: string,
  deps: Pick<GuideDeps, 'repo'>,
): Promise<ReviewResult_> {
  // 路由层之外也验证 completedAt，避免其他调用方写入非法时间
  if (input.completedAt) {
    const date = new Date(input.completedAt);
    if (isNaN(date.getTime())) {
      throw new BadRequestError('INVALID_COMPLETED_AT', 'completedAt 必须是有效的 ISO 8601 时间戳');
    }
    // 不允许未来时间（超过当前时间 5 分钟）
    if (date.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new BadRequestError('INVALID_COMPLETED_AT', 'completedAt 不能是未来时间');
    }
  }

  const rec = await deps.repo.getGuide(input.guideId, userId);
  if (!rec) throw new BadRequestError('GUIDE_NOT_FOUND', '行动引导记录不存在');

  const reviewId = randomUUID();
  const now = input.completedAt ? new Date(input.completedAt).toISOString() : new Date().toISOString();
  await deps.repo.saveGuideReview({
    guideId: input.guideId,
    reviewId,
    result: input.result,
    note: input.note,
    reviewedAt: now,
  });

  const checked = checkedRecord(rec);
  const actionCheck = JSON.parse(checked.outputJson).meta?.actionCheck;
  const nextSuggestion = actionCheck && actionCheck !== 'confirmed'
    ? '复盘只记录核实进度，条件未明确前仍需暂停。'
    : input.result === 'done'
      ? '下一步可以把这个有效做法用到相似场景上，看是否同样奏效'
      : input.result === 'partial'
        ? '下一步先弄清没做到的那部分为什么没做到，再决定是否调整行动'
        : '下一步先判断是这个行动本身不好执行，还是当下条件不允许，不要直接归因于自己';

  return {
    ok: true,
    reviewId,
    nextSuggestion,
    followup: checked.mainAction ? {
      guideId: rec.id,
      mainAction: checked.mainAction.slice(0, 500),
      reviewResult: input.result,
      observation: input.note?.trim() || undefined,
    } : undefined,
  };
}
