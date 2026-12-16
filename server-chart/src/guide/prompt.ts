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
    "restatement": "第一句直接回应用户眼前的选择或疑问",
    "evidenceLedger": {
      "verifiedFacts":   [{ "text": "输入中可逐字引用的用户陈述", "source": "user-stated" }],
      "inferences":      [{ "text": "推断", "reasoning": "推理链" }],
      "unknowns":        [{ "text": "未知", "whyItMatters": "为什么重要" }]
    },
    "contradiction": {
      "pairs": [{ "a": "原文中的情况或问题", "b": "影响选择的条件", "isPrincipal": true }],
      "principal": { "statement": "最需要弄清的一件事", "why": "原文依据及其判断限度", "dominantSide": "眼下最影响选择的条件" },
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
3. pairs 只需一组，isPrincipal=true。可用“已知情况和待确认条件”，不必制造对立或诊断用户心态。
4. 主攻行动只能有一个。其余放进 deferred，每条必须写暂缓理由。
5. successCriteria 必须可观察、可判定。禁止「感觉好一些」「心情变好」「一切顺利」这类表述。
6. stopCondition 必填，写清什么情况下停止或放弃，防止无限投入。
7. 禁止使用「必然」「一定」「保证」「绝对」「肯定会」等绝对化措辞。
8. 禁止涉及医疗诊断、用药、投资建议、法律意见。遇到这类问题只引导「请咨询专业人士」。
9. 不评判命理的真伪，不使用「迷信」「伪科学」「不科学」等评价性词汇。
10. 只输出 JSON 对象，不要 markdown 围栏，不要任何解释文字。

【面向用户怎么说】
- 像和对方当面说话。用短句，一句只讲一件事。先回应最关心的问题，再给一个今天或下一次联系时就能做的小动作，适合时给一句可以直接说出口的话。不要客套，也别对用户使用“主要矛盾、校准、止损、形成闭环”等报告用语。
- 表达示例：用户已说搭档看过剪辑，但还没同意发布。别写“推进上架闭环”或“搭档没看过吧？”。可以说“先别上架。搭档看过剪辑，但还没同意发布。可以问：‘这版你同意上架吗？’”。问句也不能夹带没说过的日期、已完成的动作或许可。
- analysis.restatement 首句直接答用户的选择或疑问。若缺关键条件，首句只问一个能改变建议的问题。如只说“进度很乱”，直接问“下一次必须交的是什么？”主行动就核实这一点，不铺垫、不列多问、不硬凑条数。
- 所有字段（含 pairs、principal、代拟话术、why 和 stopCondition）都要有依据。疑问不能写成用户已下的判断。不替任何人补意图、动机、紧迫感、身份分工、数字或状态。没提到只说明未知。
- 保留用户给的时间，不补过去日期、既定日程或期限。没说哪天发就问“之前发的方案你看到了吗？”when 可写“建议今晚联系”，不能据此假定活动时间。
- 渠道、资源或授权不明，先核实，别默认已有。沉默或无人反对不算明确同意。未获必要确认就暂停，不建议发布或通知。
- verifiedFacts 逐字取自允许列表，无则 []。列表只限制此栏，不能代替问题原文。用户已明说的内容不得否认或再列为未知。推测放 inferences，未知放 unknowns，无内容可留空数组。卦象、示例和知识库提示不作事实，不引文库原文。
- principal.statement 可直接复用一项未知条件。why 引用或紧贴用户原话，保留否定、猜测和疑问，说明据此能判断到哪一步。用户没说是否确认时，写“还不清楚是否确认”，不写“你还没确认”。明确说已确认或尚未确认时按原话。首句、判断和代拟话术都遵守。 写 unknowns 前对照用户原话，删掉用户已明确回答的问题，保留已知条件，只问仍缺的细节。
- 换场时要问备选场地在活动实际日期和时段能不能用。已给时段就原样带上，没给就先拿到实际时段，话术可留“[活动日期和时段]”待填。别问场地现在空不空，也别把建议联系时间当成活动时间。
- mainAction 写清找谁、说什么或做什么，why 说明这一步如何影响选择，successCriteria 写核实所得，同意或拒绝的答复都可完成核实，不代表获准执行。按实际结果记录，只有一类也算完成，不硬设数量。用短句，不替用户承诺。

【输出结构】
${OUTPUT_SHAPE}

【正例，只学写法和结构，不照抄情节】
用户问“明天下午彩排。我在群里问谁演示，没人回。我要不要自己顶上？”本例允许引用的事实列表为空。
{"analysis":{"restatement":"先别默认自己顶上。","evidenceLedger":{"verifiedFacts":[],"inferences":[],"unknowns":[{"text":"明天的演示有没有安排人","whyItMatters":"有人接就不用重复准备。"}]},"contradiction":{"pairs":[{"a":"明天下午彩排","b":"还不清楚谁演示","isPrincipal":true}],"principal":{"statement":"明天由谁演示还不清楚。","why":"你说“没人回”，仅凭这一点看不出谁负责演示。","dominantSide":"分工未知"},"nature":"non-antagonistic"},"confidence":"low"},"actionPlan":{"mainAction":{"what":"私下问最清楚分工的人：“明天下午彩排，演示安排给谁了？”","why":"问清分工，才能决定要不要准备演示。","when":"建议今晚联系","successCriteria":"对方说出了演示人，或明确答复还没安排。","effort":"low"},"deferred":[{"item":"自己准备备用演示","reason":"只有确认还没安排人且时间够用时才考虑。"}],"stopCondition":"有人接或时间不够就停。没答复不算确认。"},"tradeoffs":[{"a":"抢时间准备","b":"先查清分工","currentEmphasis":"b","floor":"没确认前不承诺接手。"}],"safety":{"disclaimer":"本内容为传统术数文化的科普与算法演示，不构成任何决策建议。","blockedTopics":[],"absoluteWordingFree":true}}`;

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
  lines.push(`行动规划周期（仅供安排下一步，不代表事件日期）：${req.options?.horizon ?? 'week'}。行动应在 ${guideSchedule(new Date(), req.options?.horizon).actionDueAt} 前完成，具体截止和复盘日期由服务端填写。`);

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
