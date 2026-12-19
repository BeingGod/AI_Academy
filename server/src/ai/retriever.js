import { getMeta } from '../db.js';

const K1 = 1.2;
const B = 0.75;
const MAX_CHUNK = 900;
const CJK_RUN = /[\u3400-\u9fff]+/g;
const WORD = /[a-z_][a-z0-9_]*|\d+(?:\.\d+)?/g;
const ENTITIES = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

const QUERY_STOP = new Set(
  [
    '什么', '是什', '么是', '么样', '怎么', '怎样', '么办', '么用', '为什', '如何', '有什', '么区', '么意', '意思',
    '请问', '一下', '可以', '能不', '不能', '是不', '不是', '吗', '呢', '的', '了', '是', '和', '与', '有',
    '哪些', '一个', '这个', '那个', '我们', '你们', '讲讲', '解释', '介绍', '告诉', '帮我',
  ],
);

let cache = { key: null, index: null };

export function htmlToText(html) {
  return String(html)
    .replace(/<a class="try-it"[^>]*>[\s\S]*?<\/a>/gi, '')
    .replace(/<div class="example-head">[\s\S]*?<\/div>/gi, '')
    .replace(/<pre\b[^>]*>\s*<code\b[^>]*>/gi, '\n```\n')
    .replace(/<\/code>\s*<\/pre>/gi, '\n```\n')
    .replace(/<\/?code\b[^>]*>/gi, '`')
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/tr|\/div)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(lt|gt|amp|quot|nbsp|#39);/g, (entity) => ENTITIES[entity])
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function tokenize(text) {
  const lower = String(text).toLowerCase();
  const tokens = lower.match(WORD) ?? [];
  for (const run of lower.match(CJK_RUN) ?? []) {
    if (run.length === 1) tokens.push(run);
    for (let i = 0; i + 1 < run.length; i += 1) tokens.push(run.slice(i, i + 2));
  }
  return tokens;
}

function splitLong(text) {
  if (text.length <= MAX_CHUNK) return [text];
  const pieces = [];
  let current = '';
  for (const line of text.split('\n')) {
    if (current && current.length + line.length > MAX_CHUNK) {
      pieces.push(current);
      current = '';
    }
    current = current ? `${current}\n${line}` : line;
    while (current.length > MAX_CHUNK * 1.5) {
      pieces.push(current.slice(0, MAX_CHUNK));
      current = current.slice(MAX_CHUNK);
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function sectionsOf(html) {
  return String(html)
    .split(/(?=<h[23][\s>])/i)
    .map((part) => {
      const heading = part.match(/^<h[23][^>]*>([\s\S]*?)<\/h[23]>/i);
      return { heading: heading ? htmlToText(heading[1]) : '', text: htmlToText(part) };
    })
    .filter((section) => section.text && section.heading !== '扩展阅读');
}

function buildIndex(db) {
  const rows = db
    .prepare(
      `SELECT l.course_slug, l.slug, l.title, l.html, c.title AS course_title, c.level
       FROM lessons l JOIN courses c ON c.slug = l.course_slug
       WHERE c.status = 'open' ORDER BY c.position, l.position`,
    )
    .all();
  const chunks = [];
  for (const row of rows) {
    for (const section of sectionsOf(row.html)) {
      for (const text of splitLong(section.text)) {
        const title = [row.title, section.heading].filter(Boolean).join(' ');
        const tf = new Map();
        const titleTokens = tokenize(title);
        const tokens = [...tokenize(text), ...titleTokens];
        for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
        chunks.push({
          course: { slug: row.course_slug, title: row.course_title, level: row.level },
          lesson: { slug: row.slug, title: row.title },
          heading: section.heading,
          text,
          tf,
          titleTerms: new Set(titleTokens),
          length: tokens.length,
        });
      }
    }
  }
  const df = new Map();
  for (const chunk of chunks) for (const token of chunk.tf.keys()) df.set(token, (df.get(token) ?? 0) + 1);
  const avgLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0) / Math.max(chunks.length, 1);
  return { chunks, df, avgLength };
}

function getIndex(db) {
  const key = getMeta(db, 'indexed_at');
  if (cache.key !== key || !cache.index) cache = { key, index: buildIndex(db) };
  return cache.index;
}

export function retrieve(db, query, { limit = 5, course = null, lesson = null, perLesson = 2 } = {}) {
  const { chunks, df, avgLength } = getIndex(db);
  const all = [...new Set(tokenize(query))];
  const kept = all.filter((term) => !QUERY_STOP.has(term));
  const terms = kept.length ? kept : all;
  if (!terms.length || !chunks.length) return [];
  const total = chunks.length;
  const scored = [];
  for (const chunk of chunks) {
    let score = 0;
    for (const term of terms) {
      const freq = chunk.tf.get(term);
      if (!freq) continue;
      const n = df.get(term);
      const idf = Math.log(1 + (total - n + 0.5) / (n + 0.5));
      score += (idf * freq * (K1 + 1)) / (freq + K1 * (1 - B + (B * chunk.length) / avgLength));
      if (chunk.titleTerms.has(term)) score += idf;
    }
    if (score <= 0) continue;
    if (course && chunk.course.slug === course) score *= lesson && chunk.lesson.slug === lesson ? 1.5 : 1.15;
    scored.push({ chunk, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  const perLessonCount = new Map();
  for (const { chunk, score } of scored) {
    const key = `${chunk.course.slug}/${chunk.lesson.slug}`;
    if ((perLessonCount.get(key) ?? 0) >= perLesson) continue;
    perLessonCount.set(key, (perLessonCount.get(key) ?? 0) + 1);
    picked.push({ course: chunk.course, lesson: chunk.lesson, heading: chunk.heading, text: chunk.text, score });
    if (picked.length >= limit) break;
  }
  return picked;
}
