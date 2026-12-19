import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { setMeta, transaction } from '../db.js';
import { renderChallenge, renderInline, renderLesson, renderMarkdown } from './markdown.js';

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const QID_RE = /^[a-z0-9][a-z0-9-]*$/;
const LESSON_FILE_RE = /^(\d+)-([a-z0-9][a-z0-9-]*)\.md$/;
const RUNNERS = new Set(['html', 'python']);
export const RESERVED_LESSON_SLUGS = new Set(['quiz', 'challenge', 'skip-test']);
const DEFAULT_CHALLENGE_TIMEOUT_S = 20;

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function requireString(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} 不能为空`);
  return value.trim();
}

function positiveInt(value, fallback, label) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1) throw new Error(`${label} 必须是正整数`);
  return value;
}

function loadLessons(dir, slug) {
  const files = fs
    .readdirSync(dir)
    .filter((file) => LESSON_FILE_RE.test(file))
    .sort((a, b) => Number(a.match(LESSON_FILE_RE)[1]) - Number(b.match(LESSON_FILE_RE)[1]));
  if (files.length === 0) throw new Error(`关卡 ${slug} 没有章节文件`);

  const seen = new Set();
  return files.map((file, position) => {
    const lessonSlug = file.match(LESSON_FILE_RE)[2];
    if (RESERVED_LESSON_SLUGS.has(lessonSlug)) throw new Error(`${slug}/${file}：章节 slug「${lessonSlug}」是保留字`);
    if (seen.has(lessonSlug)) throw new Error(`关卡 ${slug} 中章节 slug 重复：${lessonSlug}`);
    seen.add(lessonSlug);
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    const { data, content } = matter(raw);
    const title = requireString(data.title, `${slug}/${file} 的 title`);
    const rendered = renderLesson(content, { course: slug, lesson: lessonSlug });
    return {
      slug: lessonSlug,
      title,
      position,
      html: rendered.html,
      text: `${title} ${rendered.text}`,
      examples: rendered.examples,
      sourcePath: `${slug}/${file}`,
      sourceHash: sha256(raw),
    };
  });
}

function normalizeAnswer(question, label) {
  const count = question.options.length;
  const raw = question.type === 'multi' ? question.answer : [question.answer];
  if (!Array.isArray(raw) || raw.length === 0) throw new Error(`${label} 的 answer 不合法`);
  const answer = [...new Set(raw)].sort((a, b) => a - b);
  if (answer.length !== raw.length || answer.some((n) => !Number.isInteger(n) || n < 0 || n >= count)) {
    throw new Error(`${label} 的 answer 超出选项范围或重复`);
  }
  return answer;
}

function loadQuestions(dir, slug, lessonSlugs) {
  const file = path.join(dir, 'quiz.json');
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(data.questions)) throw new Error(`${slug}/quiz.json 缺少 questions 数组`);
  const seen = new Set();
  return data.questions.map((item, position) => {
    const label = `${slug}/quiz.json 第 ${position + 1} 题`;
    const qid = requireString(item.id, `${label} 的 id`);
    if (!QID_RE.test(qid)) throw new Error(`${label} 的 id 不合法：${qid}`);
    if (seen.has(qid)) throw new Error(`${slug}/quiz.json 中题目 id 重复：${qid}`);
    seen.add(qid);
    const type = item.type ?? 'single';
    if (type !== 'single' && type !== 'multi') throw new Error(`${label} 的 type 只能是 single 或 multi`);
    if (!Array.isArray(item.options) || item.options.length < 2 || item.options.length > 6) {
      throw new Error(`${label} 需要 2–6 个选项`);
    }
    const options = item.options.map((option, i) => renderInline(requireString(option, `${label} 选项 ${i + 1}`)));
    if (item.lesson !== undefined && !lessonSlugs.has(item.lesson)) throw new Error(`${label} 的 lesson 不存在：${item.lesson}`);
    return {
      qid,
      lessonSlug: item.lesson ?? null,
      position,
      type,
      questionHtml: renderMarkdown(requireString(item.question, `${label} 的 question`)),
      options,
      answer: normalizeAnswer({ ...item, type }, label),
      explanationHtml: renderMarkdown(requireString(item.explanation, `${label} 的 explanation`)),
    };
  });
}

function loadChallenge(dir, slug) {
  const file = path.join(dir, 'challenge.md');
  if (!fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  const rendered = renderChallenge(content);
  for (const part of ['starter', 'test', 'solution']) {
    if (typeof rendered[part] !== 'string') throw new Error(`${slug}/challenge.md 缺少 \`\`\`python ${part} 代码块`);
  }
  return {
    title: requireString(data.title, `${slug}/challenge.md 的 title`),
    html: rendered.html,
    starter: rendered.starter,
    test: rendered.test,
    solution: rendered.solution,
    timeoutMs: positiveInt(data.timeout, DEFAULT_CHALLENGE_TIMEOUT_S, `${slug}/challenge.md 的 timeout`) * 1000,
  };
}

export function loadContent(contentDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(contentDir, 'courses.json'), 'utf8'));
  const courses = [];
  const seen = new Set();

  for (const stage of manifest.stages ?? []) {
    const stageName = requireString(stage.name, '阶段名称');
    for (const level of stage.levels ?? []) {
      const slug = requireString(level.slug, '关卡 slug');
      if (!SLUG_RE.test(slug)) throw new Error(`关卡 slug 不合法：${slug}`);
      if (seen.has(slug)) throw new Error(`关卡 slug 重复：${slug}`);
      seen.add(slug);
      const runner = level.runner ?? 'python';
      if (!RUNNERS.has(runner)) throw new Error(`关卡 ${slug} 的 runner 不合法：${runner}`);
      const comingSoon = level.comingSoon === true;
      const outline = level.outline ?? [];
      if (!Array.isArray(outline) || outline.some((item) => typeof item !== 'string')) {
        throw new Error(`关卡 ${slug} 的 outline 必须是字符串数组`);
      }

      const dir = path.join(contentDir, slug);
      const lessons = comingSoon ? [] : loadLessons(dir, slug);
      const questions = comingSoon ? [] : loadQuestions(dir, slug, new Set(lessons.map((lesson) => lesson.slug)));
      const challenge = comingSoon ? null : loadChallenge(dir, slug);
      const quizSize = positiveInt(level.quiz?.size, 10, `关卡 ${slug} 的 quiz.size`);
      const quizPass = positiveInt(level.quiz?.pass, 8, `关卡 ${slug} 的 quiz.pass`);
      if (quizPass > quizSize) throw new Error(`关卡 ${slug} 的及格题数不能大于抽题数`);
      const poolSize = questions.filter((question) => !question.lessonSlug).length;
      if (!comingSoon && poolSize < quizSize) {
        throw new Error(`关卡 ${slug} 的闯关题库只有 ${poolSize} 题，少于每次抽题数 ${quizSize}`);
      }

      courses.push({
        slug,
        title: requireString(level.title, `关卡 ${slug} 的 title`),
        category: stageName,
        stageSummary: stage.summary ?? '',
        icon: requireString(level.icon, `关卡 ${slug} 的 icon`),
        color: level.color || '#056de8',
        summary: requireString(level.summary, `关卡 ${slug} 的 summary`),
        badge: requireString(level.badge, `关卡 ${slug} 的 badge`),
        runner,
        status: comingSoon ? 'soon' : 'open',
        outline,
        quizSize,
        quizPass,
        level: courses.length + 1,
        position: courses.length,
        lessons,
        questions,
        challenge,
      });
    }
  }
  if (courses.length === 0) throw new Error('courses.json 中没有任何关卡');
  return courses;
}

export function reindex(db, contentDir) {
  const startedAt = performance.now();
  const courses = loadContent(contentDir);
  const indexedAt = Date.now();
  let lessonCount = 0;
  let questionCount = 0;
  let challengeCount = 0;

  transaction(db, () => {
    db.exec('DELETE FROM questions');
    db.exec('DELETE FROM challenges');
    db.exec('DELETE FROM lessons');
    db.exec('DELETE FROM courses');
    const insertCourse = db.prepare(
      `INSERT INTO courses (slug, title, category, icon, color, summary, runner, position,
                            level, badge, status, outline, stage_summary, quiz_size, quiz_pass)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertLesson = db.prepare(
      `INSERT INTO lessons (course_slug, slug, title, position, html, text, examples, source_path, source_hash, indexed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertQuestion = db.prepare(
      `INSERT INTO questions (course_slug, qid, lesson_slug, position, type, question_html, options, answer, explanation_html)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertChallenge = db.prepare(
      `INSERT INTO challenges (course_slug, title, html, starter, test, solution, timeout_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const course of courses) {
      insertCourse.run(
        course.slug,
        course.title,
        course.category,
        course.icon,
        course.color,
        course.summary,
        course.runner,
        course.position,
        course.level,
        course.badge,
        course.status,
        JSON.stringify(course.outline),
        course.stageSummary,
        course.quizSize,
        course.quizPass,
      );
      for (const lesson of course.lessons) {
        insertLesson.run(
          course.slug,
          lesson.slug,
          lesson.title,
          lesson.position,
          lesson.html,
          lesson.text,
          JSON.stringify(lesson.examples),
          lesson.sourcePath,
          lesson.sourceHash,
          indexedAt,
        );
        lessonCount += 1;
      }
      for (const question of course.questions) {
        insertQuestion.run(
          course.slug,
          question.qid,
          question.lessonSlug,
          question.position,
          question.type,
          question.questionHtml,
          JSON.stringify(question.options),
          JSON.stringify(question.answer),
          question.explanationHtml,
        );
        questionCount += 1;
      }
      if (course.challenge) {
        const { title, html, starter, test, solution, timeoutMs } = course.challenge;
        insertChallenge.run(course.slug, title, html, starter, test, solution, timeoutMs);
        challengeCount += 1;
      }
    }
    db.exec("INSERT INTO lessons_fts (lessons_fts) VALUES ('rebuild')");
    setMeta(db, 'indexed_at', indexedAt);
  });

  return {
    courses: courses.length,
    lessons: lessonCount,
    questions: questionCount,
    challenges: challengeCount,
    indexedAt,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
