import type { LlmConfig } from '../config';
import { UpstreamError } from '../errors';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmUsage {
  promptTokens?: number;
  completionTokens?: number;
}

export interface LlmCompletion {
  text: string;
  model: string;
  usage?: LlmUsage;
}

export interface LlmClient {
  readonly mode: 'mock' | 'deepseek';
  readonly model: string;
  complete(messages: LlmMessage[], opts?: { maxTokens?: number; temperature?: number; timeoutMs?: number }): Promise<LlmCompletion>;
}

/** DeepSeek（OpenAI 兼容 /chat/completions，非流式）。 */
class DeepSeekClient implements LlmClient {
  readonly mode = 'deepseek' as const;
  readonly model: string;

  constructor(private readonly config: LlmConfig) {
    this.model = config.model;
  }

  async complete(
    messages: LlmMessage[],
    opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {},
  ): Promise<LlmCompletion> {
    const url = `${this.config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          max_tokens: opts.maxTokens ?? this.config.maxTokens,
          temperature: opts.temperature ?? this.config.temperature,
          stream: false,
        }),
        signal: AbortSignal.timeout(Math.min(this.config.timeoutMs, opts.timeoutMs ?? this.config.timeoutMs)),
      });
    } catch (err) {
      throw new UpstreamError('LLM_UNREACHABLE', `模型服务不可达：${(err as Error).message}`);
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new UpstreamError('LLM_HTTP_ERROR', `模型服务返回 ${res.status}`, body.slice(0, 500));
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new UpstreamError('LLM_EMPTY', '模型返回了空内容');

    return {
      text,
      model: data.model || this.model,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
      },
    };
  }
}

/** 没配 API Key 时的兜底：不联网，按命盘真实字段生成可辨认的模拟解读，用于本地开发与测试。 */
class MockLlmClient implements LlmClient {
  readonly mode = 'mock' as const;
  readonly model = 'mock-model';

  async complete(messages: LlmMessage[]): Promise<LlmCompletion> {
    const user = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const topic = /主题：(.+)/.exec(user)?.[1]?.trim() ?? '命理';
    const mingPalace = /命宫[：:]\s*(.+)/.exec(user)?.[1]?.trim() ?? '（未解析）';
    const questionBlock = /【用户重点关注问题】\r?\n([\s\S]*?)\r?\n\r?\n【命盘数据】/.exec(user)?.[1]?.trim();
    const siHuaLine = /【生年四化】\r?\n([^\r\n]+)/.exec(user)?.[1]?.trim() ?? '（无）';
    const daXianBlock = /【(?:当前大限|目标流年与所属大限[^】]*)】\r?\n([^\r\n]+)/.exec(user)?.[1]?.trim() ?? '（未计算）';
    const patternsBlock = /【已识别格局】\r?\n([\s\S]*?)\r?\n\r?\n【任务】/.exec(user)?.[1]?.trim() ?? '';
    const firstPatterns = patternsBlock
      .split(/\r?\n/)
      .filter((l) => l.startsWith('- '))
      .slice(0, 3)
      .map((l) => l.slice(2).split('（')[0].trim());

    const lines = [
      '【模拟解读】当前 LLM_MODE=mock，未调用真实模型（配置 DEEPSEEK_API_KEY 后将自动切换真实大模型分析）。',
      '',
      `主题：${topic}` + (questionBlock ? `｜关注问题：${questionBlock}` : ''),
      `基础坐标：${mingPalace}`,
      '',
      '一、核心结论',
      questionBlock
        ? `针对你关心的「${questionBlock}」，结合「${topic}」维度与所处运限（${daXianBlock}）来看，整体呈稳中求进之势，宜依托自身核心优势推进，保持节奏不过度冒进。（模拟输出）`
        : `围绕「${topic}」维度，此命盘核心结构重心明确，配合当前运限（${daXianBlock}），倾向先稳固基础、循序渐进地发挥长处。（模拟输出）`,
      '',
      '二、盘面依据',
      `1. 命身基调：${mingPalace}。`,
      `2. 生年四化：${siHuaLine}，提示能量重心所在。`,
      firstPatterns.length
        ? `3. 命中格局：已识别「${firstPatterns.join('」「')}」等规则格局（详见上方格局列表与古籍出处）。`
        : '3. 命中格局：本盘暂无特殊极端格局，以三方四正星曜组合的常态推演为主。',
      `4. 运限参考：${daXianBlock}。`,
      '',
      '三、运限与行动建议',
      '1. 做重要决定前多做信息核验与长期规划，发挥三方四正的协同优势。',
      '2. 保持规律作息与稳定心态，避免受短期情绪波动影响判断。（模拟输出）',
      '',
      '四、免责声明',
      '本解读仅供传统文化科普参考，不构成任何决策依据。',
    ];

    return {
      text: lines.join('\n'),
      model: 'mock-model',
      usage: { promptTokens: 0, completionTokens: 0 },
    };
  }
}

export function createLlm(config: LlmConfig): LlmClient {
  return config.mode === 'deepseek' ? new DeepSeekClient(config) : new MockLlmClient();
}
