import crypto from 'node:crypto';
import { setMeta, transaction } from '../db.js';
import { renderChallenge, renderInline, renderLesson, renderMarkdown } from './markdown.js';
import { readContent } from './sources.js';

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const QID_RE = /^[a-z0-9][a-z0-9-]*$/;
const RUNNERS = new Set(['html', 'python']);
export const RESERVED_LESSON_SLUGS = new Set(['quiz', 'challenge', 'skip-test']);
const DEFAULT_CHALLENGE_TIMEOUT_S = 20;
const DEFAULT_EXERCISE_TIMEOUT_S = 10;
export const DIFFICULTIES = ['easy', 'medium', 'hard'];

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function requireString(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} 不能为空`);
  return value.trim();
}

function positiveInt(value, fallback, label) {
  if (value === undefined || value === null) return fallback;
  if (!Number.isInteger(value) || value < 1) throw new Error(`${label} 必须是正整数`);
  return value;
}

function buildLessons(rawLessons, slug) {
  if (rawLessons.length === 0) throw new Error(`关卡 ${slug} 没有章节`);
  const seen = new Set();
  return rawLessons.map((raw, position) => {
    const label = raw.source ?? `${slug} 第 ${position + 1} 章`;
    const lessonSlug = requireString(raw.slug, `${label} 的 slug`);
    if (!SLUG_RE.test(lessonSlug)) throw new Error(`${label}：章节 slug 不合法：${lessonSlug}`);
    if (RESERVED_LESSON_SLUGS.has(lessonSlug)) throw new Error(`${label}：章节 slug「${lessonSlug}」是保留字`);
    if (seen.has(lessonSlug)) throw new Error(`关卡 ${slug} 中章节 slug 重复：${lessonSlug}`);
    seen.add(lessonSlug);
    const title = requireString(raw.title, `${label} 的 title`);
    const body = typeof raw.body === 'string' ? raw.body : '';
    const rendered = renderLesson(body, { course: slug, lesson: lessonSlug });
    return {
      slug: lessonSlug,
      title,
      position,
      html: rendered.html,
      text: `${title} ${rendered.text}`,
      examples: rendered.examples,
      sourcePath: label,
      sourceHash: sha256(`${title}\n${body}`),
    };
  });
}

function normalizeAnswer(question, label) {
  const count = question.options.length;
  if (question.type === 'single' && Array.isArray(question.answer)) throw new Error(`${label} 是单选题，必须恰好有 1 个正确选项`);
  const raw = question.type === 'multi' ? question.answer : [question.answer];
  if (!Array.isArray(raw) || raw.length === 0) throw new Error(`${label} 的 answer 不合法`);
  const answer = [...new Set(raw)].sort((a, b) => a - b);
  if (answer.length !== raw.length || answer.some((n) => !Number.isInteger(n) || n < 0 || n >= count)) {
    throw new Error(`${label} 的 answer 超出选项范围或重复`);
  }
  return answer;
}

function buildQuestions(rawQuestions, slug, lessonSlugs) {
  const seen = new Set();
  return rawQuestions.map((item, position) => {
    const label = item.label ?? `关卡 ${slug} 第 ${position + 1} 题`;
    const qid = requireString(item.id, `${label} 的 id`);
    if (!QID_RE.test(qid)) throw new Error(`${label} 的 id 不合法：${qid}`);
    if (seen.has(qid)) throw new Error(`关卡 ${slug} 中题目 id 重复：${qid}`);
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

function buildCodeTask(raw, label, defaultTimeout) {
  const rendered = renderChallenge(typeof raw.body === 'string' ? raw.body : '');
  const parts = {};
  for (const part of ['starter', 'test', 'solution']) {
    const value = typeof raw[part] === 'string' && raw[part].trim() ? raw[part].replace(/\n+$/, '') : rendered[part];
    if (typeof value !== 'string') throw new Error(`${label} 缺少 ${part} 代码`);
    parts[part] = value;
  }
  return {
    title: requireString(raw.title, `${label} 的 title`),
    html: rendered.html,
    ...parts,
    timeoutMs: positiveInt(raw.timeout, defaultTimeout, `${label} 的 timeout`) * 1000,
  };
}

function buildChallenge(raw, slug) {
  if (!raw) return null;
  return buildCodeTask(raw, raw.label ?? `关卡 ${slug} 的编程挑战`, DEFAULT_CHALLENGE_TIMEOUT_S);
}

function buildExercises(rawExercises, slug, lessonSlugs) {
  const seen = new Set();
  return rawExercises.map((raw, position) => {
    const label = raw.label ?? `关卡 ${slug} 第 ${position + 1} 道编程练习`;
    const eid = requireString(raw.id, `${label} 的 id`);
    if (!QID_RE.test(eid)) throw new Error(`${label} 的 id 不合法：${eid}`);
    if (seen.has(eid)) throw new Error(`关卡 ${slug} 中编程练习 id 重复：${eid}`);
    seen.add(eid);
    if (!lessonSlugs.has(raw.lesson)) throw new Error(`${label} 的 lesson 不存在：${raw.lesson}`);
    const difficulty = raw.difficulty ?? 'easy';
    if (!DIFFICULTIES.includes(difficulty)) throw new Error(`${label} 的 difficulty 只能是 ${DIFFICULTIES.join('、')}`);
    return { eid, lessonSlug: raw.lesson, position, difficulty, ...buildCodeTask(raw, label, DEFAULT_EXERCISE_TIMEOUT_S) };
  });
}

export function buildCourses(raw) {
  const courses = [];
  const seen = new Set();

  for (const stage of raw.stages ?? []) {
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

      const lessons = comingSoon ? [] : buildLessons(level.lessons ?? [], slug);
      const lessonSlugs = new Set(lessons.map((lesson) => lesson.slug));
      const questions = comingSoon ? [] : buildQuestions(level.questions ?? [], slug, lessonSlugs);
      const exercises = comingSoon ? [] : buildExercises(level.exercises ?? [], slug, lessonSlugs);
      const challenge = comingSoon ? null : buildChallenge(level.challenge, slug);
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
        exercises,
        challenge,
      });
    }
  }
  if (courses.length === 0) throw new Error('没有任何关卡');
  return courses;
}

export async function loadContent(config) {
  return buildCourses(await readContent(config));
}

export async function reindex(db, config) {
  const startedAt = performance.now();
  const courses = await loadContent(config);
  const indexedAt = Date.now();
  let lessonCount = 0;
  let questionCount = 0;
  let exerciseCount = 0;
  let challengeCount = 0;

  transaction(db, () => {
    db.exec('DELETE FROM questions');
    db.exec('DELETE FROM exercises');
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
    const insertExercise = db.prepare(
      `INSERT INTO exercises (course_slug, eid, lesson_slug, position, difficulty, title, html, starter, test, solution, timeout_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      for (const exercise of course.exercises) {
        const { eid, lessonSlug, position, difficulty, title, html, starter, test, solution, timeoutMs } = exercise;
        insertExercise.run(course.slug, eid, lessonSlug, position, difficulty, title, html, starter, test, solution, timeoutMs);
        exerciseCount += 1;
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
    exercises: exerciseCount,
    challenges: challengeCount,
    indexedAt,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
