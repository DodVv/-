import type { VisionConfig } from '../config';
import { UpstreamError } from '../errors';

export interface VisionAnalyzeInput {
  dataUrl: string;
  systemPrompt: string;
  userPrompt: string;
}

export interface VisionAnalyzeOutput {
  rawText: string;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
  };
}

export interface VisionClient {
  readonly mode: 'mock' | 'openai';
  readonly model: string;
  isConfigured(): boolean;
  analyzeFaceImage(input: VisionAnalyzeInput): Promise<VisionAnalyzeOutput>;
}

/** 占位视觉客户端：未配置 VISION_API_KEY 时用于本地联调与自动化测试。 */
export class MockVisionClient implements VisionClient {
  readonly mode = 'mock' as const;
  readonly model = 'mock';

  isConfigured(): boolean {
    return false;
  }

  async analyzeFaceImage(): Promise<VisionAnalyzeOutput> {
    throw new Error('MockVisionClient 不应直接发起远程多模态请求');
  }
}

/** OpenAI 兼容 /chat/completions 多模态视觉客户端（适配 GPT-4o / Qwen-VL / GLM-4V / OpenRouter 等）。 */
export class OpenAiVisionClient implements VisionClient {
  readonly mode = 'openai' as const;
  readonly model: string;

  constructor(private readonly config: VisionConfig) {
    this.model = config.model;
  }

  isConfigured(): boolean {
    return this.config.mode === 'openai' && Boolean(this.config.apiKey?.trim());
  }

  private async postChatCompletions(
    input: VisionAnalyzeInput,
    withJsonResponseFormat: boolean,
  ): Promise<Response> {
    const url = `${this.config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const body: Record<string, unknown> = {
      model: this.model,
      messages: [
        { role: 'system', content: input.systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: input.userPrompt },
            {
              type: 'image_url',
              image_url: {
                url: input.dataUrl,
                detail: 'high',
              },
            },
          ],
        },
      ],
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
      stream: false,
    };
    if (withJsonResponseFormat) {
      body.response_format = { type: 'json_object' };
    }

    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      throw new UpstreamError('VISION_UNREACHABLE', `视觉模型服务不可达：${(err as Error).message}`);
    }
  }

  async analyzeFaceImage(input: VisionAnalyzeInput): Promise<VisionAnalyzeOutput> {
    let res = await this.postChatCompletions(input, true);

    // 兼容部分不接受 response_format 参数的第三方多模态接口
    if (res.status === 400) {
      const errPreview = await res.text().catch(() => '');
      if (errPreview.includes('response_format') || errPreview.includes('json_object')) {
        res = await this.postChatCompletions(input, false);
      } else {
        throw new UpstreamError('VISION_BAD_STATUS', `视觉模型返回 HTTP 400`, errPreview.slice(0, 400));
      }
    }

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new UpstreamError(
        'VISION_BAD_STATUS',
        `视觉模型返回 HTTP ${res.status}`,
        bodyText.slice(0, 400),
      );
    }

    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw new UpstreamError('VISION_BAD_JSON', '视觉模型响应不是合法 JSON');
    }

    const obj = data as {
      model?: string;
      choices?: Array<{ message?: { content?: unknown } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = obj.choices?.[0]?.message?.content;
    const rawText = typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content
            .map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text: unknown }).text) : ''))
            .join('\n')
        : '';

    if (!rawText.trim()) {
      throw new UpstreamError('VISION_EMPTY_CONTENT', '视觉模型返回空文本');
    }

    return {
      rawText,
      model: obj.model || this.model,
      usage: obj.usage
        ? {
            promptTokens: obj.usage.prompt_tokens,
            completionTokens: obj.usage.completion_tokens,
          }
        : undefined,
    };
  }
}

export function createVisionClient(config: VisionConfig): VisionClient {
  if (config.mode === 'openai' && config.apiKey?.trim()) {
    return new OpenAiVisionClient(config);
  }
  return new MockVisionClient();
}
