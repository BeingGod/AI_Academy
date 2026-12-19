export class HttpError extends Error {
  constructor(status, code, message, extra = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (message, code = 'BAD_REQUEST') => new HttpError(400, code, message);
export const unauthorized = (message = '请先登录') => new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = '你没有权限做这个操作', code = 'FORBIDDEN') => new HttpError(403, code, message);
export const notFound = (message = '找不到你要的内容') => new HttpError(404, 'NOT_FOUND', message);
export const conflict = (message) => new HttpError(409, 'CONFLICT', message);

export function sendError(res, status, code, message, extra = undefined) {
  res.status(status).json({ error: { ...extra, code, message } });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return sendError(res, err.status, err.code, err.message, err.extra);
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'INVALID_JSON', '请求体不是合法的 JSON');
  if (err.type === 'entity.too.large') return sendError(res, 413, 'PAYLOAD_TOO_LARGE', '请求体过大');
  console.error(err);
  return sendError(res, 500, 'INTERNAL_ERROR', '服务器出了点问题，请稍后再试');
}
