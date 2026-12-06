/** 统一 HTTP 错误：routes 只抛这几种，由 app 的 errorHandler 序列化。 */
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export class BadRequestError extends HttpError {
  constructor(code: string, message: string, details?: unknown) {
    super(400, code, message, details);
  }
}

export class NotFoundError extends HttpError {
  constructor(message = '记录不存在') {
    super(404, 'NOT_FOUND', message);
  }
}

export class UpstreamError extends HttpError {
  constructor(code: string, message: string, details?: unknown) {
    super(502, code, message, details);
  }
}
