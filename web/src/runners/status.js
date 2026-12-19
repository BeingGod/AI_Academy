export function PY_STATUS_TEXT({ status, detail }) {
  if (status === 'loading') return '正在加载 Python 环境（首次约需 10 秒）…';
  if (status === 'packages') return `正在加载扩展包：${detail}（首次加载较慢，之后会缓存）…`;
  if (status === 'error') return 'Python 环境加载失败';
  if (status === 'ready') return 'Python 环境已就绪';
  return '';
}
