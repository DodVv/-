import type {
  BirthInputPayload,
  ChartDetailResponse,
  ChartListResponse,
  ChartResponse,
  GuideListItem,
  GuideRequest,
  GuideResponse,
  HealthStatus,
  InterpretRequest,
  InterpretResponse,
  PromptPreviewResponse,
  ReviewResult,
} from '../types/chart';
import type {
  CastMethod,
  DivineCastResponse,
  DivineDetailRecord,
  DivineInterpretResponse,
  DivinePromptPreview,
  DivineSummary,
  DivineTossResponse,
  LiuyaoChart,
  YaoThrowValue,
} from '../types/divine';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
const USER_ID_STORAGE_KEY = 'meiriyisuan_user_id';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredUserId(): string {
  try {
    const existing = localStorage.getItem(USER_ID_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{1,64}$/.test(existing)) return existing;
    const generated = `web-${crypto.randomUUID().slice(0, 8)}`;
    localStorage.setItem(USER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'web-guest';
  }
}

export function setStoredUserId(nextId: string): string {
  const cleaned = nextId.trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(cleaned)) {
    throw new Error('用户标识只允许字母、数字、下划线与短横线（1–64 字符）');
  }
  try {
    localStorage.setItem(USER_ID_STORAGE_KEY, cleaned);
  } catch {
    // 忽略无存储权限场景
  }
  return cleaned;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const userId = getStoredUserId();
  const headers = new Headers(init?.headers);
  if (!headers.has('x-user-id')) headers.set('x-user-id', userId);
  if (init?.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '无法连接排盘服务，请确认 server-chart 已启动（默认 8787 端口）');
  }

  const text = await response.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!response.ok) {
    const errObj = (data.error ?? {}) as { code?: string; message?: string };
    throw new ApiError(
      response.status,
      errObj.code ?? `HTTP_${response.status}`,
      errObj.message ?? `请求失败（HTTP ${response.status}）`,
    );
  }

  return data as unknown as T;
}

export const chartApi = {
  getHealth: () => requestJson<HealthStatus>('/healthz'),

  createChart: (payload: BirthInputPayload) =>
    requestJson<ChartResponse>('/api/chart', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listCharts: (limit = 20, offset = 0) =>
    requestJson<ChartListResponse>(`/api/charts?limit=${limit}&offset=${offset}`),

  getChart: (id: string) => requestJson<ChartDetailResponse>(`/api/charts/${encodeURIComponent(id)}`),

  deleteChart: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/charts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  interpret: (payload: InterpretRequest) =>
    requestJson<InterpretResponse>('/api/chart/interpret', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  previewPrompt: (payload: Omit<InterpretRequest, 'refresh'>) =>
    requestJson<PromptPreviewResponse>('/api/chart/prompt', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createGuide: (payload: GuideRequest) =>
    requestJson<GuideResponse>('/api/guide', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listGuides: (limit = 20, offset = 0) =>
    requestJson<{ items: GuideListItem[]; limit: number; offset: number; nextOffset: number | null }>(
      `/api/guides?limit=${limit}&offset=${offset}`,
    ),

  getGuide: (id: string) => requestJson<GuideResponse>(`/api/guide/${encodeURIComponent(id)}`),

  deleteGuide: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/guide/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  reviewGuide: (payload: { guideId: string; result: ReviewResult; note?: string }) =>
    requestJson<{ ok: boolean; reviewId: string; nextSuggestion?: string;
      followup?: NonNullable<GuideRequest['context']['historySummary']>[number];
    }>('/api/guide/review', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const divineApi = {
  tossCoins: () =>
    requestJson<DivineTossResponse>('/api/divine/toss', {
      method: 'POST',
    }),

  cast: (payload: {
    datetime: string;
    question: string;
    method: CastMethod;
    throws?: YaoThrowValue[];
    save?: boolean;
  }) =>
    requestJson<DivineCastResponse>('/api/divine', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  list: (limit = 15, offset = 0) =>
    requestJson<{ items: DivineSummary[]; limit: number; offset: number; nextOffset: number | null }>(
      `/api/divines?limit=${limit}&offset=${offset}`,
    ),

  get: (id: string) => requestJson<DivineDetailRecord>(`/api/divines/${encodeURIComponent(id)}`),

  remove: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/divines/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  interpret: (payload: { divineId?: string; chart?: LiuyaoChart; refresh?: boolean }) =>
    requestJson<DivineInterpretResponse>('/api/divine/interpret', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  previewPrompt: (payload: { divineId?: string; chart?: LiuyaoChart }) =>
    requestJson<DivinePromptPreview>('/api/divine/prompt', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
