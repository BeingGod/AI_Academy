import { createDirectus, rest, staticToken } from '@directus/sdk';

const MAX_RETRIES = 5;

// Directus 按 IP 限制请求频率，超出时返回 429：等待后重试，批量更新教程时会用到
export async function fetchWithRetry(url, options) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, options);
    if (response.status !== 429 || attempt >= MAX_RETRIES) return response;
    await response.body?.cancel();
    const seconds = Number(response.headers.get('retry-after')) || 1;
    await new Promise((resolve) => setTimeout(resolve, Math.min(seconds, 10) * 1000));
  }
}

export function createCmsClient(url, token) {
  if (!url) throw new Error('未配置 CMS_URL');
  if (!token) throw new Error('未配置 CMS 访问令牌');
  return createDirectus(url.replace(/\/+$/, ''), { globals: { fetch: fetchWithRetry } }).with(staticToken(token)).with(rest());
}

export function cmsErrorMessage(error) {
  const detail = error?.errors?.map((item) => item.message).join('；');
  return detail || error?.message || String(error);
}
