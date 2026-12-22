import { getMeta } from '../db.js';
import { escapeHtml } from './markdown.js';

const MARK_START = '\u0001';
const MARK_END = '\u0002';

const COURSE_COLUMNS = `c.slug, c.title, c.category, c.icon, c.color, c.summary, c.runner, c.level, c.badge, c.status,
  c.outline, c.stage_summary, c.quiz_size, c.quiz_pass`;

function courseInfo(row) {
  return {
    slug: row.slug,
    title: row.title,
    stage: row.category,
    icon: row.icon,
    color: row.color,
    summary: row.summary,
    runner: row.runner,
    level: row.level,
    badge: row.badge,
    status: row.status,
    outline: JSON.parse(row.outline),
  };
}

export function listPath(db) {
  const rows = db
    .prepare(
      `SELECT ${COURSE_COLUMNS},
              (SELECT slug FROM lessons l WHERE l.course_slug = c.slug ORDER BY position LIMIT 1) AS first_lesson,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_slug = c.slug) AS lesson_count,
              (SELECT COUNT(*) FROM exercises e WHERE e.course_slug = c.slug) AS exercise_count,
              EXISTS (SELECT 1 FROM challenges ch WHERE ch.course_slug = c.slug) AS has_challenge
       FROM courses c ORDER BY c.level`,
    )
    .all();
  const stages = [];
  for (const row of rows) {
    let stage = stages.find((item) => item.name === row.category);
    if (!stage) {
      stage = { name: row.category, summary: row.stage_summary, levels: [] };
      stages.push(stage);
    }
    stage.levels.push({
      ...courseInfo(row),
      firstLesson: row.first_lesson,
      lessonCount: row.lesson_count,
      exerciseCount: row.exercise_count,
      hasChallenge: Boolean(row.has_challenge),
    });
  }
  return stages;
}

export function getCourse(db, slug) {
  const row = db.prepare(`SELECT ${COURSE_COLUMNS} FROM courses c WHERE c.slug = ?`).get(slug);
  if (!row) return null;
  const lessons = db
    .prepare('SELECT slug, title FROM lessons WHERE course_slug = ? ORDER BY position')
    .all(slug)
    .map((lesson) => ({ slug: lesson.slug, title: lesson.title }));
  const counts = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM questions WHERE course_slug = ? AND lesson_slug IS NULL) AS pool,
              (SELECT COUNT(*) FROM questions WHERE course_slug = ? AND lesson_slug IS NOT NULL) AS practice,
              (SELECT COUNT(*) FROM exercises WHERE course_slug = ?) AS exercises`,
    )
    .get(slug, slug, slug);
  const challenge = db.prepare('SELECT title FROM challenges WHERE course_slug = ?').get(slug);
  const neighbours = db.prepare('SELECT slug, title, level, status FROM courses WHERE level IN (?, ?) ORDER BY level').all(row.level - 1, row.level + 1);
  const pick = (level) => {
    const item = neighbours.find((n) => n.level === level);
    return item ? { slug: item.slug, title: item.title, level: item.level, status: item.status } : null;
  };
  return {
    ...courseInfo(row),
    lessons,
    quiz: { size: row.quiz_size, pass: row.quiz_pass, poolSize: counts.pool },
    practiceCount: counts.practice,
    exerciseCount: counts.exercises,
    challenge: challenge ? { title: challenge.title } : null,
    prevLevel: pick(row.level - 1),
    nextLevel: pick(row.level + 1),
  };
}

function lessonRow(db, courseSlug, lessonSlug) {
  return db
    .prepare(
      `SELECT l.slug, l.title, l.position, l.html, l.examples, l.indexed_at, c.title AS course_title, c.runner, c.level
       FROM lessons l JOIN courses c ON c.slug = l.course_slug
       WHERE l.course_slug = ? AND l.slug = ?`,
    )
    .get(courseSlug, lessonSlug);
}

export function lessonExists(db, courseSlug, lessonSlug) {
  return Boolean(db.prepare('SELECT 1 FROM lessons WHERE course_slug = ? AND slug = ?').get(courseSlug, lessonSlug));
}

export function getLesson(db, courseSlug, lessonSlug) {
  const row = lessonRow(db, courseSlug, lessonSlug);
  if (!row) return null;
  const neighbour = db.prepare(
    'SELECT slug, title FROM lessons WHERE course_slug = ? AND position = ?',
  );
  const prev = neighbour.get(courseSlug, row.position - 1);
  const next = neighbour.get(courseSlug, row.position + 1);
  const examples = JSON.parse(row.examples).map(({ n, lang }) => ({ n, lang }));
  return {
    course: { slug: courseSlug, title: row.course_title, runner: row.runner, level: row.level },
    slug: row.slug,
    title: row.title,
    html: row.html,
    examples,
    prev: prev ? { slug: prev.slug, title: prev.title } : null,
    next: next ? { slug: next.slug, title: next.title } : null,
    updatedAt: row.indexed_at,
  };
}

export function getExample(db, courseSlug, lessonSlug, n) {
  const row = lessonRow(db, courseSlug, lessonSlug);
  if (!row) return null;
  const example = JSON.parse(row.examples).find((item) => item.n === n);
  if (!example) return null;
  return {
    n,
    lang: example.lang,
    code: example.code,
    course: { slug: courseSlug, title: row.course_title },
    lesson: { slug: row.slug, title: row.title },
  };
}

function toSnippetHtml(raw) {
  return escapeHtml(raw)
    .replaceAll(MARK_START, '<mark>')
    .replaceAll(MARK_END, '</mark>');
}

function likeSnippet(text, query, radius = 30) {
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0) return text.slice(0, radius * 2) + (text.length > radius * 2 ? '…' : '');
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + query.length + radius);
  return (
    (start > 0 ? '…' : '') +
    text.slice(start, index) +
    MARK_START +
    text.slice(index, index + query.length) +
    MARK_END +
    text.slice(index + query.length, end) +
    (end < text.length ? '…' : '')
  );
}

export function searchLessons(db, query, limit = 30) {
  const q = query.trim();
  let rows;
  if ([...q].length >= 3) {
    const phrase = `"${q.replaceAll('"', '""')}"`;
    rows = db
      .prepare(
        `SELECT l.course_slug, l.slug, l.title, c.title AS course_title,
                snippet(lessons_fts, 1, '${MARK_START}', '${MARK_END}', '…', 24) AS snippet,
                (l.title LIKE '%' || ? || '%' ESCAPE '\\') AS title_hit
         FROM lessons_fts
         JOIN lessons l ON l.id = lessons_fts.rowid
         JOIN courses c ON c.slug = l.course_slug
         WHERE lessons_fts MATCH ?
         ORDER BY title_hit DESC, bm25(lessons_fts), c.position, l.position
         LIMIT ?`,
      )
      .all(escapeLike(q), phrase, limit)
      .map((row) => ({ ...row, snippet: toSnippetHtml(row.snippet) }));
  } else {
    const pattern = `%${escapeLike(q)}%`;
    rows = db
      .prepare(
        `SELECT l.course_slug, l.slug, l.title, l.text, c.title AS course_title,
                (l.title LIKE ? ESCAPE '\\') AS title_hit
         FROM lessons l JOIN courses c ON c.slug = l.course_slug
         WHERE l.title LIKE ? ESCAPE '\\' OR l.text LIKE ? ESCAPE '\\'
         ORDER BY title_hit DESC, c.position, l.position
         LIMIT ?`,
      )
      .all(pattern, pattern, pattern, limit)
      .map((row) => ({ ...row, snippet: toSnippetHtml(likeSnippet(row.text, q)) }));
  }
  return rows.map((row) => ({
    course: { slug: row.course_slug, title: row.course_title },
    lesson: { slug: row.slug, title: row.title },
    snippet: row.snippet,
  }));
}

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function indexStatus(db, source = 'dir') {
  const counts = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM courses) AS courses, (SELECT COUNT(*) FROM lessons) AS lessons,
              (SELECT COUNT(*) FROM questions) AS questions,
              (SELECT COUNT(*) FROM exercises) AS exercises, (SELECT COUNT(*) FROM challenges) AS challenges`,
    )
    .get();
  const indexedAt = getMeta(db, 'indexed_at');
  let lastError = null;
  try {
    lastError = JSON.parse(getMeta(db, 'index_error') || 'null');
  } catch {
    lastError = null;
  }
  return { ...counts, indexedAt: indexedAt ? Number(indexedAt) : null, source, lastError };
}
