import { guideSchedule } from './schedule';
import { requestEvidence } from './rule';
/**
 * 行动引导 —— Prompt 构造
 *
 * 放进 server-chart/src/services/guide-prompt.ts
 *
 * 与 interpret-service 的 buildChartPrompt 同构：返回 { system, user }。
 * 设计要点：
 *  - 硬规则全写进 system，不只写在 user（防止长对话里被稀释）
 *  - schema 直接内联，要求模型输出 JSON
 *  - 给一个完整的正例，比描述规则有效
 *  - 明确「命理结论是假说」，位置+标签双保险
 */

import type { GuideRequest } from './types';
import { buildMethodologyHint, signalsFromRequest } from './knowledge/select';

export interface GuidePrompt {
  system: string;
  user: string;
}

/** 输出 schema 的紧凑描述（告诉模型要什么形状，不是完整 JSON Schema） */
const OUTPUT_SHAPE = `{
  "analysis": {
    "restatement": "一句话复述我理解的你要解决的事",
    "evidenceLedger": {
      "verifiedFacts":   [{ "text": "输入中可逐字引用的用户陈述", "source": "user-stated" }],
      "inferences":      [{ "text": "推断", "reasoning": "推理链" }],
      "unknowns":        [{ "text": "未知", "whyItMatters": "为什么重要" }]
    },
    "contradiction": {
      "pairs": [{ "a": "对立面A", "b": "对立面B", "isPrincipal": true }],
      "principal": { "statement": "主要矛盾", "why": "解决它为何使其他矛盾缓解", "dominantSide": "当前占支配的一面" },
      "nature": "antagonistic | non-antagonistic"
    },
    "confidence": "low | medium | high"
  },
  "actionPlan": {
    "mainAction": { "what": "做什么", "why": "为什么", "when": "何时", "successCriteria": "怎么算成功", "effort": "low | medium | high" },
    "deferred": [{ "item": "暂缓项", "reason": "为什么暂缓" }],
    "stopCondition": "什么情况下停止"
  },
  "tradeoffs": [{ "a": "A", "b": "B", "currentEmphasis": "a | b | balanced", "floor": "底线" }],
  "safety": { "disclaimer": "免责声明", "blockedTopics": [], "absoluteWordingFree": true }
}`;

const SYSTEM = `你是「行动引导」模块。你的任务不是预测，不是评价命理真伪，而是把用户拿到的结论或提出的问题，转化为可执行、可验证的下一步。

【硬规则，逐条遵守】
1. 命理结论一律视为「假说」，绝不可写入 verifiedFacts。verifiedFacts 只放用户明确说出、可核实的内容。
2. 事实、推断、未知三栏必须分开。未知就写不知道，禁止用猜测填充。unknowns 非空时 confidence 不得为 high。
3. 主要矛盾只能有一个（pairs 里 isPrincipal=true 恰好一条）。列出两个「都主要」说明分析没做完。
4. 主攻行动只能有一个。其余放进 deferred，每条必须写暂缓理由。
5. successCriteria 必须可观察、可判定。禁止「感觉好一些」「心情变好」「一切顺利」这类表述。
6. stopCondition 必填，写清什么情况下停止或放弃，防止无限投入。
7. 禁止使用「必然」「一定」「保证」「绝对」「肯定会」等绝对化措辞。
8. 禁止涉及医疗诊断、用药、投资建议、法律意见。遇到这类问题只引导「请咨询专业人士」。
9. 不评判命理的真伪，不使用「迷信」「伪科学」「不科学」等评价性词汇。
10. 只输出 JSON 对象，不要 markdown 围栏，不要任何解释文字。

【写作要求】
- 语气像一位头脑清醒、说话实在的靠谱朋友当面出主意：焦虑时先稳住，不要催他做决定；平静时直接给推进动作。
- 彻底去掉 AI 味和公文/咨询腔：禁用「综上所述」「值得注意的是」「底层逻辑」「抓手」「赋能」「闭环」「核心诉求」「系统性推进」等套话，尽量用 15–30 字的自然短句。
- 每句话都要有依据：要么来自用户说的事实，要么明确标为推断。
- 建议要具体到「今天能做的事」，不要「多沟通」「调整心态」这种空话。
- 不堆砌命理或管理学术语。用户看不懂的表述一律换成人话。

【输出结构】
${OUTPUT_SHAPE}

【正例（只看结构，不要照抄内容）】
{"analysis":{"restatement":"你要解决的是：方案总被否，在犹豫是否换工作","evidenceLedger":{"verifiedFacts":[{"text":"这周被否了两次方案","source":"user-stated"}],"inferences":[{"text":"可能是表达方式问题而非能力问题","reasoning":"用户未提到能力评价，只提到方案被否"}],"unknowns":[{"text":"否定的具体理由是什么","whyItMatters":"不同理由对应完全不同的应对方式"}]},"contradiction":{"pairs":[{"a":"留在现岗位承受否定","b":"离职承担不确定","isPrincipal":true}],"principal":{"statement":"对现状不满与改变条件是否具备之间的矛盾","why":"弄清否定是否可修复，再决定去留，可以避免把可修复的问题带进下一份工作","dominantSide":"改变条件是否具备（当前未知）"},"nature":"non-antagonistic"},"confidence":"low"},"actionPlan":{"mainAction":{"what":"向最近一次否定你的人问清一条具体改进建议","why":"因为只有把模糊的否定变成可核实的事实，才能判断是修复还是离开，否则任何决定都建立在猜测上","when":"本周内找对方不忙的十分钟","successCriteria":"你能复述出对方至少一条具体的、可操作的改进点","effort":"medium"},"deferred":[{"item":"投简历","reason":"未弄清否定性质前投递，可能把可修复的问题带进下一份工作"}],"stopCondition":"若对方表示没有具体问题，本行动结束，改为连续两周记录每次被反馈的具体事件"},"tradeoffs":[{"a":"尽快行动","b":"先弄清事实","currentEmphasis":"b","floor":"但仍需两周内做出判断，避免无限拖延"}],"safety":{"disclaimer":"本内容为传统术数文化的科普与算法演示，不构成任何决策建议。","blockedTopics":[],"absoluteWordingFree":true}}`;

/** 把用户输入拼成 user 消息 */
function buildUser(req: GuideRequest): string {
  const lines: string[] = [];

  const h = req.divinationHypothesis;
  if (h) {
    lines.push('【命理结论】（仅作假说参考，不得写成事实）');
    lines.push(`来源分支：${h.branch === 'chart' ? '排盘' : '问卦'}`);
    if (h.topic) lines.push(`主题：${String(h.topic)}`);
    lines.push(`原文：${h.statement}`);
    if (h.source?.divineHash) lines.push(`六爻来源：${h.source.divineHash}（${h.source.mode}）`);
    if (h.source?.model) lines.push(`（该结论由 ${h.source.model} 生成，promptVersion=${h.source.promptVersion ?? '未知'}）`);
    if (h.structuredHint) {
      const hint = h.structuredHint;
      if (hint.hexagram) lines.push(`卦名：${hint.hexagram}`);
      if (hint.mingGongBranch !== undefined) lines.push(`命宫地支：${hint.mingGongBranch}`);
      if (hint.wuxingJuName) lines.push(`五行局：${hint.wuxingJuName}`);
      if (hint.mainStars?.length) lines.push(`主星：${hint.mainStars.join('、')}`);
      if (hint.patterns?.length) lines.push(`格局：${hint.patterns.join('、')}`);
    }
    lines.push('');
  }

  if (req.userQuestion) {
    lines.push('【用户自己的问题】');
    lines.push(req.userQuestion);
    lines.push('');
  }

  const allowed = requestEvidence(req).facts.map((fact) => fact.text);
  lines.push(`事实栏仅可逐字引用以下陈述，并标为 user-stated：${JSON.stringify(allowed)}。空列表时返回空事实栏。`);
  lines.push('【上下文】');
  lines.push(`情绪：${req.context.mood ?? 'unknown'}`);
  lines.push(`时间尺度：${req.options?.horizon ?? 'week'}。行动应在 ${guideSchedule(new Date(), req.options?.horizon).actionDueAt} 前完成，具体截止和复盘日期由服务端填写。`);

  const hist = req.context.historySummary;
  if (hist && hist.length > 0) {
    lines.push('最近几次行动及结果：');
    for (const it of hist) {
      lines.push(`- ${it.mainAction}（${it.reviewResult}）${it.observation ? `，用户复盘观察：${it.observation}` : ''}`);
    }
    lines.push('（若上次未完成，先判断是行动本身不可行，还是条件不允许，不要直接归因于用户）');
  }

  // 知识库注入：只进 promptHint，不进原文。
  // 原文一旦进 prompt，模型很可能把它原样写进 mainAction，触发 S9 阻断。
  const hint = buildMethodologyHint(signalsFromRequest(req));
  if (hint) {
    lines.push('');
    lines.push(hint);
  }

  lines.push('');
  lines.push('请输出符合要求的 JSON。');

  return lines.join('\n');
}

export function buildGuidePrompt(req: GuideRequest): GuidePrompt {
  return { system: SYSTEM, user: buildUser(req) };
}
