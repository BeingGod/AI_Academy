import { Jieba } from '@node-rs/jieba';
import { dict } from '@node-rs/jieba/dict.js';
import { create, insertMultiple, search } from '@orama/orama';
import { stopwords as mandarinStopwords } from '@orama/stopwords/mandarin';
import { getMeta } from '../db.js';

const MAX_CHUNK = 900;
const CANDIDATES = 40;
const ENTITIES = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const QUESTION_WORDS = [
  '什么', '怎么', '怎样', '怎么办', '为什么', '如何', '请问', '一下', '可以', '能不能', '是不是', '区别', '意思',
  '哪些', '一个', '这个', '那个', '我们', '你们', '讲讲', '解释', '介绍', '告诉', '帮我', '吗', '呢', '的', '了', '是',
];

const WORD_LIKE = /[\p{L}\p{N}]/u;
const STOP_WORDS = new Set([...mandarinStopwords, ...QUESTION_WORDS]);

let jieba = null;
let cache = { key: null, index: null };

export function tokenize(text) {
  jieba ??= Jieba.withDict(dict);
  return jieba
    .cutForSearch(String(text), true)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => WORD_LIKE.test(word) && !STOP_WORDS.has(word));
}

const tokenizer = {
  language: 'mandarin',
  normalizationCache: new Map(),
  tokenize: (raw) => tokenize(raw),
};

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

async function buildIndex(db) {
  const rows = db
    .prepare(
      `SELECT l.course_slug, l.slug, l.title, l.html, c.title AS course_title, c.level
       FROM lessons l JOIN courses c ON c.slug = l.course_slug
       WHERE c.status = 'open' ORDER BY c.position, l.position`,
    )
    .all();
  const docs = [];
  for (const row of rows) {
    for (const section of sectionsOf(row.html)) {
      for (const text of splitLong(section.text)) {
        docs.push({
          title: [row.title, section.heading].filter(Boolean).join(' '),
          text,
          course: row.course_slug,
          courseTitle: row.course_title,
          level: row.level,
          lesson: row.slug,
          lessonTitle: row.title,
          heading: section.heading,
        });
      }
    }
  }
  const index = create({
    schema: { title: 'string', text: 'string' },
    components: { tokenizer },
  });
  await insertMultiple(index, docs);
  return index;
}

function getIndex(db) {
  const key = getMeta(db, 'indexed_at');
  if (cache.key !== key || !cache.index) {
    const index = buildIndex(db);
    cache = { key, index };
    index.catch(() => {
      if (cache.index === index) cache = { key: null, index: null };
    });
  }
  return cache.index;
}

export async function retrieve(db, query, { limit = 5, course = null, lesson = null, perLesson = 2 } = {}) {
  const index = await getIndex(db);
  const result = await search(index, {
    term: String(query),
    properties: ['title', 'text'],
    boost: { title: 2 },
    threshold: 1,
    limit: CANDIDATES,
  });
  const scored = result.hits.map(({ document, score }) => {
    let boosted = score;
    if (course && document.course === course) boosted *= lesson && document.lesson === lesson ? 1.5 : 1.15;
    return { document, score: boosted };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  const perLessonCount = new Map();
  for (const { document, score } of scored) {
    const key = `${document.course}/${document.lesson}`;
    if ((perLessonCount.get(key) ?? 0) >= perLesson) continue;
    perLessonCount.set(key, (perLessonCount.get(key) ?? 0) + 1);
    picked.push({
      course: { slug: document.course, title: document.courseTitle, level: document.level },
      lesson: { slug: document.lesson, title: document.lessonTitle },
      heading: document.heading,
      text: document.text,
      score,
    });
    if (picked.length >= limit) break;
  }
  return picked;
}
