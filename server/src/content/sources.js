// 教程内容来源：把 Directus 或本地目录中的内容读成统一的原始结构，交给 indexer.buildCourses 校验与渲染。
// 原始结构：{ stages: [{ name, summary, levels: [{ slug, title, icon, color, summary, badge, runner, comingSoon, outline,
//   quiz: { size, pass }, lessons: [{ slug, title, body, source }], questions: [{ id, lesson, type, question, options, answer,
//   explanation, label }], exercises: [{ id, lesson, title, difficulty, timeout, body, starter, test, solution, label }], challenge: { title, timeout, body, starter, test, solution, label } | null }] }] }
import fs from 'node:fs';
import path from 'node:path';
import { readItems } from '@directus/sdk';
import matter from 'gray-matter';
import { createCmsClient } from '../cms/client.js';

const LESSON_FILE_RE = /^(\d+)-([a-z0-9][a-z0-9-]*)\.md$/;
const EXERCISE_FILE_RE = /^([a-z0-9][a-z0-9-]*)\.md$/;

const bySort = (a, b) => (a.sort ?? Number.MAX_SAFE_INTEGER) - (b.sort ?? Number.MAX_SAFE_INTEGER) || a.id - b.id;

function readDirLevel(dir, level) {
  const slug = level.slug;
  const lessons = fs
    .readdirSync(dir)
    .filter((file) => LESSON_FILE_RE.test(file))
    .sort((a, b) => Number(a.match(LESSON_FILE_RE)[1]) - Number(b.match(LESSON_FILE_RE)[1]))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
      return { slug: file.match(LESSON_FILE_RE)[2], title: data.title, body: content, source: `${slug}/${file}` };
    });

  const quizFile = path.join(dir, 'quiz.json');
  let questions = [];
  if (fs.existsSync(quizFile)) {
    const data = JSON.parse(fs.readFileSync(quizFile, 'utf8'));
    if (!Array.isArray(data.questions)) throw new Error(`${slug}/quiz.json 缺少 questions 数组`);
    questions = data.questions.map((item, i) => ({ ...item, label: `${slug}/quiz.json 第 ${i + 1} 题` }));
  }

  const exerciseDir = path.join(dir, 'exercises');
  const exercises = !fs.existsSync(exerciseDir)
    ? []
    : fs
        .readdirSync(exerciseDir)
        .filter((file) => EXERCISE_FILE_RE.test(file))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
        .map((file) => {
          const { data, content } = matter(fs.readFileSync(path.join(exerciseDir, file), 'utf8'));
          const { title, lesson, difficulty, timeout } = data;
          return { id: file.match(EXERCISE_FILE_RE)[1], lesson, title, difficulty, timeout, body: content, label: `${slug}/exercises/${file}` };
        });

  const challengeFile = path.join(dir, 'challenge.md');
  let challenge = null;
  if (fs.existsSync(challengeFile)) {
    const { data, content } = matter(fs.readFileSync(challengeFile, 'utf8'));
    challenge = { title: data.title, timeout: data.timeout, body: content, label: `${slug}/challenge.md` };
  }
  return { lessons, questions, exercises, challenge };
}

export function readContentDir(contentDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(contentDir, 'courses.json'), 'utf8'));
  return {
    stages: (manifest.stages ?? []).map((stage) => ({
      name: stage.name,
      summary: stage.summary,
      levels: (stage.levels ?? []).map((level) => {
        const dir = path.join(contentDir, String(level.slug));
        const parts = level.comingSoon === true || !fs.existsSync(dir) ? { lessons: [], questions: [], exercises: [], challenge: null } : readDirLevel(dir, level);
        return { ...level, ...parts };
      }),
    })),
  };
}

async function readAll(client, collection, fields) {
  return client.request(readItems(collection, { fields, limit: -1 }));
}

export async function readCms({ url, token }) {
  const client = createCmsClient(url, token);
  const [stages, courses, lessons, questions, exercises] = await Promise.all([
    readAll(client, 'stages', ['id', 'sort', 'name', 'summary']),
    readAll(client, 'courses', ['*']),
    readAll(client, 'lessons', ['id', 'sort', 'status', 'course', 'slug', 'title', 'body']),
    readAll(client, 'questions', ['id', 'sort', 'course', 'lesson', 'qid', 'type', 'question', 'options', 'explanation']),
    readAll(client, 'exercises', ['id', 'sort', 'lesson', 'eid', 'title', 'difficulty', 'timeout', 'body', 'starter', 'test', 'solution']),
  ]);
  const published = lessons.filter((lesson) => lesson.status !== 'draft');
  const lessonSlug = new Map(published.map((lesson) => [lesson.id, lesson.slug]));
  const lessonCourse = new Map(published.map((lesson) => [lesson.id, lesson.course]));
  const draftLessons = new Set(lessons.filter((lesson) => lesson.status === 'draft').map((lesson) => lesson.id));

  return {
    stages: stages.sort(bySort).map((stage) => ({
      name: stage.name,
      summary: stage.summary ?? '',
      levels: courses
        .filter((course) => course.stage === stage.id)
        .sort(bySort)
        .map((course) => ({
          slug: course.slug,
          title: course.title,
          icon: course.icon,
          color: course.color,
          summary: course.summary,
          badge: course.badge,
          runner: course.runner ?? 'python',
          comingSoon: course.coming_soon === true,
          outline: course.outline ?? [],
          quiz: { size: course.quiz_size ?? undefined, pass: course.quiz_pass ?? undefined },
          lessons: published
            .filter((lesson) => lesson.course === course.id)
            .sort(bySort)
            .map((lesson) => ({ slug: lesson.slug, title: lesson.title, body: lesson.body ?? '', source: `cms:lessons/${lesson.id}` })),
          questions: questions
            .filter((question) => question.course === course.id && !draftLessons.has(question.lesson))
            .sort(bySort)
            .map((question) => {
              const options = Array.isArray(question.options) ? question.options : [];
              const answer = options.flatMap((option, i) => (option?.correct ? [i] : []));
              return {
                id: question.qid,
                lesson: question.lesson == null ? undefined : (lessonSlug.get(question.lesson) ?? `#${question.lesson}`),
                type: question.type ?? 'single',
                question: question.question,
                options: options.map((option) => option?.text),
                answer: (question.type ?? 'single') === 'multi' ? answer : answer.length === 1 ? answer[0] : answer,
                explanation: question.explanation,
                label: `关卡 ${course.slug} 的题目 ${question.qid ?? `#${question.id}`}`,
              };
            }),
          exercises: exercises
            .filter((exercise) => lessonCourse.get(exercise.lesson) === course.id)
            .sort(bySort)
            .map((exercise) => ({
              id: exercise.eid,
              lesson: lessonSlug.get(exercise.lesson),
              title: exercise.title,
              difficulty: exercise.difficulty ?? undefined,
              timeout: exercise.timeout ?? undefined,
              body: exercise.body ?? '',
              starter: exercise.starter ?? undefined,
              test: exercise.test ?? undefined,
              solution: exercise.solution ?? undefined,
              label: `关卡 ${course.slug} 的编程练习 ${exercise.eid ?? `#${exercise.id}`}`,
            })),
          challenge: course.challenge_title?.trim()
            ? {
                title: course.challenge_title,
                timeout: course.challenge_timeout ?? undefined,
                body: course.challenge_body ?? '',
                starter: course.challenge_starter ?? undefined,
                test: course.challenge_test ?? undefined,
                solution: course.challenge_solution ?? undefined,
                label: `关卡 ${course.slug} 的编程挑战`,
              }
            : null,
        })),
    })),
  };
}

export async function readContent(config) {
  if (config.cms?.url) return readCms(config.cms);
  return readContentDir(config.contentDir);
}
