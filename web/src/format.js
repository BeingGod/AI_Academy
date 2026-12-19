export function formatTime(timestamp) {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false });
}

export const SITE_NAME = '智学 AI';

export const badgeSrc = (slug) => `/badges/${slug}.svg`;

export function setTitle(title) {
  document.title = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} - 从 Python 到 AI 的闯关式学习`;
}
