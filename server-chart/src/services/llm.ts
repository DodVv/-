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
  complete(messages: LlmMessage[], opts?: { maxTokens?: number; temperature?: number }): Promise<LlmCompletion>;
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
    opts: { maxTokens?: number; temperature?: number } = {},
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
        signal: AbortSignal.timeout(this.config.timeoutMs),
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

/** 没配 API Key 时的兜底：不联网，返回可辨认的占位文本，用于本地开发与测试。 */
class MockLlmClient implements LlmClient {
  readonly mode = 'mock' as const;
  readonly model = 'mock-model';

  async complete(messages: LlmMessage[]): Promise<LlmCompletion> {
    const user = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const topic = /主题：(.+)/.exec(user)?.[1]?.trim() ?? '命理';
    const mingPalace = /命宫[：:]\s*(.+)/.exec(user)?.[1]?.trim() ?? '（未解析）';
    return {
      text: [
        '【模拟解读】当前 LLM_MODE=mock，未调用真实模型。本段用于验证接口链路、缓存与前端渲染。',
        '',
        `主题：${topic}`,
        `命宫信息：${mingPalace}`,
        '',
        '一、总览',
        '此命盘的整体结构偏稳，主导星曜落在命宫与三方四正，做事有章法，遇事倾向先观察再行动。（占位文本）',
        '',
        '二、依据',
        '以上判断仅来自给出的命盘字段，未引入盘外星曜。真实模型的解读会在同一结构下展开，并逐条引用命盘依据。（占位文本）',
        '',
        '三、提示',
        '命理属于传统文化范畴，宜作自我观察的参考，不宜作为医疗、投资、婚恋等决策依据。（占位文本）',
        '',
        '本解读仅供文化参考，不具备预测效力。',
      ].join('\n'),
      model: 'mock-model',
      usage: { promptTokens: 0, completionTokens: 0 },
    };
  }
}

export function createLlm(config: LlmConfig): LlmClient {
  return config.mode === 'deepseek' ? new DeepSeekClient(config) : new MockLlmClient();
}
