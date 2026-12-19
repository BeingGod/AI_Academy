import { reactive } from 'vue';
import MarkdownIt from 'markdown-it';
import { ApiError } from './api.js';
import { session } from './session.js';

export const aiState = reactive({ ready: false, enabled: false, quota: null });
export const aiChat = reactive({ open: false });

export function openAiChat() {
  aiChat.open = true;
}

let pending = null;
export function loadAiStatus(force = false) {
  if (aiState.ready && !force) return Promise.resolve(aiState);
  pending ??= fetch('/api/ai/status', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
    .then((res) => (res.ok ? res.json() : { enabled: false, quota: null }))
    .then((data) => {
      aiState.enabled = Boolean(data.enabled);
      aiState.quota = data.quota ?? null;
    })
    .catch(() => {
      aiState.enabled = false;
    })
    .finally(() => {
      aiState.ready = true;
      pending = null;
    });
  return pending;
}

export function quotaText() {
  const quota = aiState.quota;
  if (!quota || quota.remaining === null || quota.remaining === undefined) return '';
  return `今日剩余 ${quota.remaining} 次`;
}

export async function streamAi(path, body, { onEvent, signal }) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    if (signal?.aborted) return;
    throw new ApiError(0, 'NETWORK_ERROR', '连不上服务器，检查一下网络再试试');
  }
  if (!res.ok || !res.headers.get('content-type')?.includes('ndjson')) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (res.status === 401) session.user = null;
    const message = data?.error?.message ?? (res.status >= 502 ? '服务器暂时出了点问题，请稍后再试' : `请求失败（${res.status}）`);
    throw new ApiError(res.status, data?.error?.code ?? `HTTP_${res.status}`, message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.type === 'start' && aiState.quota && event.remaining !== undefined) {
      aiState.quota = { ...aiState.quota, remaining: event.remaining, used: aiState.quota.used + 1 };
    }
    onEvent(event);
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        handle(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
      }
    }
    handle(buffer);
  } catch {
    if (signal?.aborted) return;
    throw new ApiError(0, 'STREAM_BROKEN', '连接断开了，请再试一次');
  }
}

const md = new MarkdownIt({ html: false, linkify: true });
const defaultLink = md.renderer.rules.link_open ?? ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const href = tokens[idx].attrGet('href') ?? '';
  if (!href.startsWith('/') || href.startsWith('//')) {
    tokens[idx].attrSet('target', '_blank');
    tokens[idx].attrSet('rel', 'noopener noreferrer');
  }
  return defaultLink(tokens, idx, options, env, self);
};

export function renderAnswer(text, sources = []) {
  const html = md.render(text ?? '');
  if (!sources.length) return html;
  return html.replace(/<(pre|code)[\s\S]*?<\/\1>|\[(\d{1,2})\]/g, (match, tag, n) => {
    if (tag) return match;
    const source = sources[Number(n) - 1];
    if (!source) return match;
    const title = md.utils.escapeHtml(`${source.course.title} › ${source.lesson.title}${source.heading ? ` › ${source.heading}` : ''}`);
    return `<a class="cite" href="/${source.course.slug}/${source.lesson.slug}" title="${title}">${n}</a>`;
  });
}
