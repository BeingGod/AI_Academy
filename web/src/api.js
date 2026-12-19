export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const UNAVAILABLE = new Set([502, 503, 504]);

export async function api(path, { method = 'GET', body } = {}) {
  const options = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
  if (method !== 'GET') {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body ?? {});
  }
  let res;
  try {
    res = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '连不上服务器，检查一下网络再试试');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (!data?.error && UNAVAILABLE.has(res.status)) {
      throw new ApiError(res.status, 'SERVICE_UNAVAILABLE', '服务器暂时出了点问题，请稍后再试');
    }
    const error = new ApiError(res.status, data?.error?.code ?? `HTTP_${res.status}`, data?.error?.message ?? `请求失败（${res.status}）`);
    if (data?.error?.retryAt) error.retryAt = data.error.retryAt;
    throw error;
  }
  return data;
}

export const lessonPath = (course, lesson) => `/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`;
