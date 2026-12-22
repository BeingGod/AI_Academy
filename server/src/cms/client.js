import { createDirectus, rest, staticToken } from '@directus/sdk';

export function createCmsClient(url, token) {
  if (!url) throw new Error('未配置 CMS_URL');
  if (!token) throw new Error('未配置 CMS 访问令牌');
  return createDirectus(url.replace(/\/+$/, '')).with(staticToken(token)).with(rest());
}

export function cmsErrorMessage(error) {
  const detail = error?.errors?.map((item) => item.message).join('；');
  return detail || error?.message || String(error);
}
