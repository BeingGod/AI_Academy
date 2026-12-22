import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js/lib/common';

const HIGHLIGHT_ALIASES = { html: 'xml', js: 'javascript', py: 'python', sh: 'bash', shell: 'bash' };
const RUNNERS = { html: 'html', css: 'css', js: 'js', javascript: 'js', python: 'python', py: 'python' };

const md = new MarkdownIt({ html: false, linkify: true });

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function highlight(code, lang) {
  const language = HIGHLIGHT_ALIASES[lang] || lang;
  if (language && hljs.getLanguage(language)) {
    return hljs.highlight(code, { language, ignoreIllegals: true }).value;
  }
  return escapeHtml(code);
}

function renderFence(token, ctx) {
  const [rawLang = '', ...flags] = token.info.trim().split(/\s+/);
  const lang = rawLang.toLowerCase();
  const code = token.content.replace(/\n$/, '');
  const langClass = lang ? ` language-${escapeHtml(lang)}` : '';
  const pre = `<pre class="code-block"><code class="hljs${langClass}">${highlight(code, lang)}</code></pre>`;
  const runner = RUNNERS[lang];
  if (!flags.includes('try') || !runner) return `${pre}\n`;

  const n = ctx.examples.length + 1;
  ctx.examples.push({ n, lang: runner, code });
  const href = `/try/${ctx.course}/${ctx.lesson}/${n}`;
  return (
    `<div class="example"><div class="example-head">实例</div>${pre}` +
    `<a class="try-it" href="${href}" target="_blank" rel="noopener">尝试一下 »</a></div>\n`
  );
}

function extractText(tokens) {
  const parts = [];
  for (const token of tokens) {
    if (token.type === 'inline') {
      for (const child of token.children ?? []) {
        if (child.type === 'text' || child.type === 'code_inline') parts.push(child.content);
      }
    } else if (token.type === 'fence' || token.type === 'code_block') {
      parts.push(token.content);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

md.renderer.rules.fence = (tokens, idx, options, env) => renderFence(tokens[idx], env.lesson);

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  if (/^https?:\/\//i.test(token.attrGet('href') ?? '')) {
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer');
  }
  return self.renderToken(tokens, idx, options);
};

const CHALLENGE_PARTS = new Set(['starter', 'test', 'solution']);
const emptyEnv = () => ({ lesson: { course: '', lesson: '', examples: [] } });

export function renderMarkdown(source) {
  return md.render(String(source ?? ''), emptyEnv());
}

export function renderInline(source) {
  return md.renderInline(String(source ?? ''));
}

export function renderChallenge(source) {
  const env = emptyEnv();
  const tokens = md.parse(source, env);
  const parts = {};
  const kept = tokens.filter((token) => {
    if (token.type !== 'fence') return true;
    const [lang = '', part] = token.info.trim().split(/\s+/);
    if (!CHALLENGE_PARTS.has(part)) return true;
    if (!['python', 'py'].includes(lang.toLowerCase())) throw new Error(`挑战代码块 ${part} 必须是 python`);
    if (parts[part] !== undefined) throw new Error(`挑战代码块 ${part} 重复`);
    parts[part] = token.content.replace(/\n$/, '');
    return false;
  });
  return { html: md.renderer.render(kept, md.options, env), ...parts };
}

// 把挑战 Markdown 拆成题面与 starter/test/solution 三段代码（用于导入内容管理系统）
export function splitChallenge(source) {
  const lines = source.split('\n');
  const parts = {};
  const drop = new Set();
  for (const token of md.parse(source, emptyEnv())) {
    if (token.type !== 'fence' || !token.map) continue;
    const part = token.info.trim().split(/\s+/)[1];
    if (!CHALLENGE_PARTS.has(part)) continue;
    parts[part] = token.content.replace(/\n$/, '');
    for (let i = token.map[0]; i < token.map[1]; i += 1) drop.add(i);
  }
  const body = lines.filter((_, i) => !drop.has(i)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { body, ...parts };
}

export function renderLesson(source, { course, lesson }) {
  const env = { lesson: { course, lesson, examples: [] } };
  const tokens = md.parse(source, env);
  const html = md.renderer.render(tokens, md.options, env);
  return { html, text: extractText(tokens), examples: env.lesson.examples };
}
