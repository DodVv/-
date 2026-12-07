import { http } from '@kit.NetworkKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import type {
  ApiErrorEnvelope,
  ChartData,
  ChartDetailResponse,
  ChartListResponse,
  ChartRequest,
  ChartResponse,
  HealthzResponse,
  InterpretRequest,
  InterpretResponse
} from '../model/ChartData';

const DOMAIN: number = 0x0000;
const TAG: string = 'ChartApi';

/**
 * server-chart 的 HTTP 客户端。
 * 注意：模拟器访问宿主机用 10.0.2.2，真机要换成电脑的局域网 IP。
 */
export class ChartApi {
  static async healthz(baseUrl: string): Promise<HealthzResponse> {
    const text: string = await ChartApi.requestJson(baseUrl + '/healthz', http.RequestMethod.GET);
    return JSON.parse(text) as HealthzResponse;
  }

  static async fetchChart(baseUrl: string, req: ChartRequest): Promise<ChartResponse> {
    const text: string = await ChartApi.requestJson(baseUrl + '/api/chart', http.RequestMethod.POST, JSON.stringify(req));
    return JSON.parse(text) as ChartResponse;
  }

  static async listCharts(baseUrl: string, limit: number = 10): Promise<ChartListResponse> {
    const text: string = await ChartApi.requestJson(
      baseUrl + '/api/charts?limit=' + limit.toString(),
      http.RequestMethod.GET
    );
    return JSON.parse(text) as ChartListResponse;
  }

  static async getChartDetail(baseUrl: string, id: string): Promise<ChartDetailResponse> {
    const text: string = await ChartApi.requestJson(baseUrl + '/api/charts/' + id, http.RequestMethod.GET);
    return JSON.parse(text) as ChartDetailResponse;
  }

  static async interpret(
    baseUrl: string,
    chart: ChartData,
    topic: string,
    targetYear?: number,
    question?: string,
    refresh: boolean = false
  ): Promise<InterpretResponse> {
    const req: InterpretRequest = {
      chart: chart,
      topic: topic,
      refresh: refresh
    };
    if (targetYear !== undefined) {
      req.targetYear = targetYear;
    }
    if (question !== undefined && question.trim().length > 0) {
      req.question = question.trim();
    }
    const text: string = await ChartApi.requestJson(
      baseUrl + '/api/chart/interpret',
      http.RequestMethod.POST,
      JSON.stringify(req)
    );
    return JSON.parse(text) as InterpretResponse;
  }

  private static async requestJson(
    url: string,
    method: http.RequestMethod,
    body?: string
  ): Promise<string> {
    const client: http.HttpRequest = http.createHttp();
    try {
      const options: http.HttpRequestOptions = {
        method: method,
        header: {
          'Content-Type': 'application/json',
          'x-user-id': 'harmony-demo'
        },
        expectDataType: http.HttpDataType.STRING,
        connectTimeout: 8000,
        readTimeout: 70000
      };
      if (body !== undefined) {
        options.extraData = body;
      }
      const response: http.HttpResponse = await client.request(url, options);
      const text: string = response.result as string;
      if (response.responseCode !== 200) {
        throw new Error(ChartApi.describeError(response.responseCode, text));
      }
      return text;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      const be: BusinessError = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'request failed: %{public}s', JSON.stringify(be));
      throw new Error(ChartApi.describeNetworkError(url, be));
    } finally {
      client.destroy();
    }
  }

  /**
   * 把 NetworkKit 的错误码翻译成人话。
   * 2300007 = 连不上服务器、2300028 = 超时、2300006 = 域名解析失败——
   * 这三种九成是「后端没起」或「地址填错」，报原始错误码对使用者毫无帮助。
   */
  private static describeNetworkError(url: string, be: BusinessError): string {
    const idx: number = url.indexOf('/api/');
    const healthIdx: number = url.indexOf('/healthz');
    const cut: number = idx > 0 ? idx : healthIdx;
    const base: string = cut > 0 ? url.slice(0, cut) : url;
    if (be.code === 2300007 || be.code === 2300028 || be.code === 2300006) {
      return '连不上服务端 ' + base + '（' + be.code.toString() + '）。先在电脑上起后端：' +
        'cd server-chart 然后 npm run dev；模拟器用 10.0.2.2，真机用电脑局域网 IP';
    }
    return '网络请求失败（' + be.code.toString() + '）：' + be.message;
  }

  private static describeError(status: number, text: string): string {
    try {
      const envelope: ApiErrorEnvelope = JSON.parse(text) as ApiErrorEnvelope;
      return `HTTP ${status} ${envelope.error.code}：${envelope.error.message}`;
    } catch (error) {
      return `HTTP ${status}：${text.slice(0, 120)}`;
    }
  }
}
