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
  complete(messages: LlmMessage[], opts?: { maxTokens?: number; temperature?: number; json?: boolean }): Promise<LlmCompletion>;
}

class DeepSeekClient implements LlmClient {
  readonly mode = 'deepseek' as const;
  readonly model: string;

  constructor(private readonly config: LlmConfig) {
    this.model = config.model;
  }

  async complete(
    messages: LlmMessage[],
    opts: { maxTokens?: number; temperature?: number; json?: boolean } = {},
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
          ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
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
    if (!text) {
      throw new UpstreamError('LLM_EMPTY', '模型返回内容为空');
    }

    return {
      text,
      model: data.model || this.model,
      usage: data.usage
        ? {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
          }
        : undefined,
    };
  }
}

class MockLlmClient implements LlmClient {
  readonly mode = 'mock' as const;
  readonly model = 'mock-model';

  async complete(messages: LlmMessage[]): Promise<LlmCompletion> {
    const userMsg = messages.find((m) => m.role === 'user')?.content ?? '';
    const benLine = userMsg.match(/本卦：([^\n]+)/)?.[1] ?? '未知本卦';
    const bianLine = userMsg.match(/变卦：([^\n]+)/)?.[1] ?? '无变卦';
    const questionLine = userMsg.match(/所问事项：([^\n]+)/)?.[1] ?? '';

    const text = [
      `【模拟断卦解读｜${benLine}】`,
      `（当前为 LLM_MODE=mock 占位返回，配置 DEEPSEEK_API_KEY 后将生成完整自然语言文化解读。）`,
      '',
      `1. 卦象结构与趋势：本卦为 ${benLine}，变卦为 ${bianLine}。所问「${questionLine}」需结合月建日辰旺衰及用神位置综合观察。`,
      '2. 关键爻位观察：请重点核对世爻、应爻及动爻化变关系，并留意旬空或月破之爻。',
      '3. 文化科普参考与建议：本解读基于京房纳甲规则骨架生成，仅供传统文化参考，实际决策可点击「行动引导」进一步拆解客观事实。',
    ].join('\n');

    return {
      text,
      model: this.model,
      usage: { promptTokens: 0, completionTokens: 0 },
    };
  }
}

export function createLlm(config: LlmConfig): LlmClient {
  return config.mode === 'deepseek' ? new DeepSeekClient(config) : new MockLlmClient();
}
