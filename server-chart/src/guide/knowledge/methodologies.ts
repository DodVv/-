/**
 * 行动引导 —— 方法论知识库（方法论维）
 *
 * 本文件由 docs/action-guide/build_methodologies.py 自动生成，请勿手工编辑。
 *
 * 一级单位是「方法论」，每个方法论挂若干引文编号（见 citations.ts）与
 * 可注入 prompt 的结构化提示。方法论结构借鉴 qiushi-skill 的九大工具，
 * 但措辞面向本产品的个人行动场景重写，不复用其面向工程师的表述。
 */

/** 方法论在流程中的触发点 */
export type MethodStage =
  | 'intake'      // 理解诉求、收集事实
  | 'analysis'    // 拆矛盾、定主要矛盾
  | 'planning'    // 定主攻、设成功判据
  | 'review';     // 复盘闭环

export interface Methodology {
  /** 稳定标识，kebab-case */
  key: string;
  /** 中文名 */
  name: string;
  /** 一句话说明它解决什么问题 */
  question: string;
  /** 在七步流程中的触发点 */
  stage: MethodStage;
  /** 什么时候该用 */
  when: string[];
  /** 什么时候不该用 */
  notWhen: string[];
  /** 操作规程，按顺序执行 */
  procedure: string[];
  /** 该方法论常见的错误用法 */
  pitfalls: string[];
  /** 可注入 prompt 的简短提示（不含原文引用，规避 S9） */
  promptHint: string;
  /** 关联引文编号 */
  citations: string[];
  /** 检索标签 */
  tags: string[];
}

export const METHODOLOGIES: readonly Methodology[] = [
  {
    key: "investigation-first",
    name: "调查研究",
    question: "在给建议之前，我掌握的事实够不够？",
    stage: "intake",
    when: [
      "用户描述含糊、只有结论没有经过",
      "情绪强烈但事实稀薄",
      "要从命理结论转出一份事实清单",
    ],
    notWhen: [
      "用户已给出完整、可核实的具体事实",
      "只是对已有行动做形式调整",
    ],
    procedure: [
      "把用户说的话逐条拆成可核实的事实",
      "标出哪些是自己的推断，写明推理链",
      "列出还不知道、但会影响判断的项",
      "事实不足时，宁可只问一个问题，也不先给建议",
    ],
    pitfalls: [
      "把推断写进事实栏",
      "用命理结论填补事实空白",
      "一次追问太多把用户问烦",
    ],
    promptHint: "先判断事实是否足够支撑建议；不足时 unknowns 必须写明缺什么、缺了会导致什么后果，不要用猜测补齐。",
    citations: ["C1", "C2", "C3", "L5", "L6", "L7", "L8", "L3"],
    tags: ["investigation", "facts", "intake"],
  },
  {
    key: "contradiction-analysis",
    name: "矛盾分析",
    question: "这件事里到底是什么在互相拉扯，哪一对是主要的？",
    stage: "analysis",
    when: [
      "头绪多、多个因素互相牵制",
      "同一个问题反复出现",
      "优先级说不清、根因不明",
    ],
    notWhen: [
      "只有一件事要做，没有对立面",
      "用户已明确要执行的单一动作",
    ],
    procedure: [
      "把所有对立面成对列出",
      "判定哪一对规定了其他矛盾，标为唯一主要矛盾",
      "说明解决它为什么能使其他矛盾缓解（因果检验）",
      "指出当前占支配地位的那一面",
      "判定这一矛盾是对抗性还是非对抗性",
    ],
    pitfalls: [
      "列出两个都称主要",
      "把现象当矛盾",
      "只描述矛盾不给支配面，分析停在半路",
    ],
    promptHint: "主要矛盾必须唯一，且要写出「解决它为何使其他矛盾缓解」的因果链；写不出因果链说明找错了。",
    citations: ["B1", "B2", "B3", "B4", "B5"],
    tags: ["contradiction", "analysis", "root-cause"],
  },
  {
    key: "concentrate-forces",
    name: "集中兵力",
    question: "如果只能推一件事，推哪件？",
    stage: "planning",
    when: [
      "想做或该做的事有很多",
      "以前的建议摊得太开，一件都没完成",
      "要给出一周内真正能落地的一步",
    ],
    notWhen: [
      "只有单一任务",
      "几件事彼此独立可并行且都不紧急",
    ],
    procedure: [
      "列出全部候选动作",
      "按「影响范围 × 是否解锁其他事」排序",
      "只留一个主攻，其余全部进暂缓并写明理由",
      "给主攻配可观察的成功判据与终止条件",
    ],
    pitfalls: [
      "主攻写成一个宽泛方向而不是一个动作",
      "暂缓项不给理由，等于没排序",
      "主攻选得太难，用户根本不会开始",
    ],
    promptHint: "mainAction 只能有一个，必须具体到「今天或本周能做完的一步」；其余一律进 deferred 并写暂缓理由。",
    citations: ["G1", "G2", "L2", "L9", "L11"],
    tags: ["concentrate", "focus", "priority", "planning"],
  },
  {
    key: "practice-cognition",
    name: "实践认识论",
    question: "这个判断怎么用一次最小的实践去验证？",
    stage: "planning",
    when: [
      "只能给出假说，无法直接确认真假",
      "用户想靠想明白而不是试一次来解决",
      "要给建议设定可验证的成功标准",
    ],
    notWhen: [
      "事实清楚、只需执行",
      "还没形成任何假说（应先去调查）",
    ],
    procedure: [
      "把待验证的判断写成一句可证伪的话",
      "设计一个成本最低、当天能完成的验证动作",
      "写明什么结果算验证成功、什么算失败",
      "写明循环终止条件，防止无限试下去",
    ],
    pitfalls: [
      "成功判据写成「感觉好一些」",
      "验证动作太大，一次做不完",
      "没有终止条件，变成反复折腾",
    ],
    promptHint: "每条建议都要能被一次具体行动验证；successCriteria 必须可观察、可判定，禁止主观感受类表述。",
    citations: ["A1", "A2", "A3", "A4", "A5"],
    tags: ["practice", "verify", "hypothesis", "planning"],
  },
  {
    key: "overall-planning",
    name: "统筹兼顾",
    question: "满足了这一头，会不会伤到那一头？",
    stage: "planning",
    when: [
      "多个目标互相制约，优化一个会伤害另一个",
      "用户只盯一头，忽略了另一头的代价",
      "要给出当前阶段的侧重与底线",
    ],
    notWhen: [
      "只有单一目标",
      "用户已明确取舍",
    ],
    procedure: [
      "列出互相制约的目标对",
      "为每一对定出当前阶段的侧重",
      "为每一对写一条不可突破的底线",
      "指出顾此失彼时最先出问题的地方",
    ],
    pitfalls: [
      "每对都写「平衡」，等于没有取舍",
      "只写侧重不写底线，失衡时没有刹车",
    ],
    promptHint: "tradeoffs 要写清当前侧重与底线；「balanced」只有在确实无法判断轻重时才用。",
    citations: ["M1", "M2", "L1"],
    tags: ["tradeoff", "balance", "planning"],
  },
  {
    key: "mass-line",
    name: "群众路线",
    question: "谁手里有我需要的真实情况？",
    stage: "analysis",
    when: [
      "用户自己说不清，但相关的人知道",
      "需要向具体的人核实而不是自己猜",
      "建议需要拿回给当事人确认",
    ],
    notWhen: [
      "信息源单一且完整",
      "处于纯执行阶段",
    ],
    procedure: [
      "找出掌握真实情况的人或渠道",
      "设计一个具体的、打扰成本低的核实方式",
      "把收集到的零散信息归纳成一条判断",
      "拿回给对方确认后再定行动",
    ],
    pitfalls: [
      "闭门造车替用户想象别人的想法",
      "把「多沟通」当建议，没有具体对象和问法",
    ],
    promptHint: "需要外部信息时，把「向谁、问什么、怎么问」写进 mainAction，而不是笼统建议多沟通。",
    citations: ["E1", "E2", "L8"],
    tags: ["mass-line", "stakeholder", "analysis"],
  },
  {
    key: "spark-prairie-fire",
    name: "星火燎原",
    question: "资源很少时，先在哪站稳？",
    stage: "planning",
    when: [
      "目标很大但资源、时间、心气都不足",
      "面对宏大目标不知从何下手",
      "做了很多零散事却没有积累",
    ],
    notWhen: [
      "已有稳固基础，只是修改现有安排",
    ],
    procedure: [
      "评估当前实际可用的时间与精力",
      "选一个能站住、能复用、能扩展的最小切入点",
      "先把它做扎实，形成可见的小成果",
      "有了根据地再逐步扩大范围",
    ],
    pitfalls: [
      "把切入点选成宏大目标的小号版本，仍然做不完",
      "四处出击，每件都碰一下",
    ],
    promptHint: "目标过大时，把主攻收缩到「能在一周内做出可见结果」的最小切入点上，并说明它如何成为后续的基础。",
    citations: ["J1", "J2"],
    tags: ["spark", "small-start", "planning"],
  },
  {
    key: "protracted-strategy",
    name: "持久战略",
    question: "这是长期的事，现在处在哪个阶段？",
    stage: "planning",
    when: [
      "问题跨月甚至跨年，短期不可能解决",
      "用户想一把梭或已经想放弃",
      "资源暂时不足但方向是对的",
    ],
    notWhen: [
      "当前这一轮就能解决",
    ],
    procedure: [
      "客观评估当前态势，不夸大也不贬低",
      "判定处在积累期、相持期还是转折期",
      "写明进入下一阶段的转换条件",
      "即使在困难阶段也给出一个局部可推进的点",
    ],
    pitfalls: [
      "用「慢慢来」代替具体阶段判断",
      "把相持期的困难误判为失败",
    ],
    promptHint: "horizon=month 或更长时，要指出当前所处阶段与进入下一阶段的条件，并至少给一个当下可推进的局部动作。",
    citations: ["F1", "F2"],
    tags: ["protracted", "long-horizon", "stage"],
  },
  {
    key: "criticism-self-criticism",
    name: "批评与自我批评",
    question: "上一次的行动，问题出在哪儿？",
    stage: "review",
    when: [
      "有历史复盘记录需要解读",
      "同一类问题反复出现",
      "用户对上次结果不满意",
    ],
    notWhen: [
      "首次使用，没有历史记录",
    ],
    procedure: [
      "先区分「行动本身不可行」与「条件不允许」",
      "对事不对人，只针对可改变的部分",
      "给出具体可执行的改进项，不泛泛而谈",
      "把改进项纳入下一次主攻",
    ],
    pitfalls: [
      "把失败直接归因于用户意志力",
      "复盘变成情绪评价",
    ],
    promptHint: "解读历史时先判断是行动设计问题还是执行条件问题，不要直接归因于用户；改进项必须具体可执行。",
    citations: ["I1", "I2"],
    tags: ["review", "self-criticism", "retrospective"],
  },
  {
    key: "seek-truth-from-facts",
    name: "实事求是",
    question: "我是在从事实出发，还是在从概念出发？",
    stage: "intake",
    when: [
      "全程适用，作为总原则",
      "发现结论先于事实出现时用来纠偏",
    ],
    notWhen: [
      "无（总原则，始终适用）",
    ],
    procedure: [
      "从客观存在的实际情况出发",
      "从实际情况中引出判断",
      "让判断服务于行动，而不是让行动迁就判断",
    ],
    pitfalls: [
      "先有结论再找证据",
      "把通用规律直接套到具体处境上",
    ],
    promptHint: "一切判断必须能追溯到用户说出的事实；无法追溯的，必须标为推断或未知。",
    citations: ["D1", "D2", "L12", "L13"],
    tags: ["facts", "seek-truth", "principle"],
  },
  {
    key: "prepare-before-acting",
    name: "不打无准备之仗",
    question: "条件齐不齐？不齐就先别动。",
    stage: "planning",
    when: [
      "行动依赖外部条件（他人配合、时机、资源）",
      "用户想立刻行动但条件明显不足",
    ],
    notWhen: [
      "行动完全在用户自己掌控之内，随时可做",
    ],
    procedure: [
      "列出这次行动依赖的前置条件",
      "逐条判断是否已经具备",
      "对不具备的条件，指出准备方式或替代路径",
      "条件确实不齐时，把准备本身当作本次主攻",
    ],
    pitfalls: [
      "以「准备不足」为借口无限拖延",
      "条件清单列成愿望清单",
    ],
    promptHint: "行动若依赖外部条件，要在 why 或 when 里说明该条件是否具备；不具备时，把「补齐条件」作为主攻。",
    citations: ["L10"],
    tags: ["prepare", "conditions", "planning"],
  },
  {
    key: "no-quantity-no-judgment",
    name: "胸中有数",
    question: "这件事的数量方面我清楚吗？",
    stage: "analysis",
    when: [
      "用户凭感觉描述「很多」「总是」「一直」",
      "判断需要量化才站得住",
      "要判断问题有多严重",
    ],
    notWhen: [
      "问题本身是一次性、无数量维度的事件",
    ],
    procedure: [
      "把模糊描述换成可量化的说法",
      "确认数量级的来源是记忆还是估算",
      "数量不清时，把它列入 unknowns 并说明为什么重要",
    ],
    pitfalls: [
      "用「程度不严重」之类的模糊判断代替数量",
      "把用户随口说的数字当作精确事实",
    ],
    promptHint: "遇到「很多/总是/一直」这类模糊表述，要么追一个可量化的问法，要么列入 unknowns，不要默认成立。",
    citations: ["L3"],
    tags: ["quantify", "investigation", "analysis"],
  },
];

const BY_KEY = new Map(METHODOLOGIES.map((m) => [m.key, m]));

export function getMethodology(key: string): Methodology | undefined {
  return BY_KEY.get(key);
}

export function methodologiesByStage(stage: MethodStage): Methodology[] {
  return METHODOLOGIES.filter((m) => m.stage === stage);
}
