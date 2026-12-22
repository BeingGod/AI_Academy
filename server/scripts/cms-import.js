// 把本地教程目录（courses.json + <关卡>/NN-slug.md、quiz.json、challenge.md、exercises/*.md、images/*）批量导入内容管理系统。
// 用法（workstation）：deploy/deploy.sh cms-import <容器内目录> [--replace]
//   目录需先放进 api 容器可读的位置，例如 data/import（挂载为 /app/data/import）。
//   默认只在内容管理系统中还没有任何关卡时导入；加 --replace 会先删除已有的全部教程内容。
import assert from 'node:assert/strict';
import path from 'node:path';
import { createItems, deleteItems, readItems } from '@directus/sdk';
import { cmsErrorMessage, createCmsClient } from '../src/cms/client.js';
import { publishImages } from '../src/cms/images.js';
import { buildCourses } from '../src/content/indexer.js';
import { exerciseFields } from '../src/cms/schema.js';
import { splitChallenge } from '../src/content/markdown.js';
import { readCms, readContentDir } from '../src/content/sources.js';

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const dir = args.find((arg) => !arg.startsWith('--'));
if (!dir) {
  console.error('用法：node scripts/cms-import.js <教程目录> [--replace]');
  process.exit(2);
}

const env = process.env;
const cms = createCmsClient(env.CMS_URL, env.CMS_ADMIN_TOKEN);
const log = (message) => console.log(`[cms-import] ${message}`);
const COLLECTIONS = ['exercises', 'questions', 'lessons', 'courses', 'stages'];

async function clearAll() {
  for (const collection of COLLECTIONS) {
    const ids = (await cms.request(readItems(collection, { fields: ['id'], limit: -1 }))).map((item) => item.id);
    if (ids.length) await cms.request(deleteItems(collection, ids));
    log(`已删除 ${collection} ${ids.length} 条`);
  }
}

function toOptions(question) {
  const correct = new Set(Array.isArray(question.answer) ? question.answer : [question.answer]);
  return (question.options ?? []).map((text, i) => ({ text, correct: correct.has(i) }));
}

async function importContent(raw) {
  let lessonCount = 0;
  let questionCount = 0;
  let exerciseCount = 0;
  for (const [stageIndex, stage] of raw.stages.entries()) {
    const [stageItem] = await cms.request(createItems('stages', [{ name: stage.name, summary: stage.summary ?? '', sort: stageIndex + 1 }]));
    for (const [levelIndex, level] of stage.levels.entries()) {
      const challenge = level.challenge ? { ...level.challenge, ...splitChallenge(level.challenge.body) } : null;
      const [course] = await cms.request(
        createItems('courses', [
          {
            stage: stageItem.id,
            sort: levelIndex + 1,
            slug: level.slug,
            title: level.title,
            icon: level.icon,
            color: level.color || '#056de8',
            summary: level.summary,
            badge: level.badge,
            runner: level.runner ?? 'python',
            coming_soon: level.comingSoon === true,
            outline: level.outline ?? [],
            quiz_size: level.quiz?.size ?? 10,
            quiz_pass: level.quiz?.pass ?? 8,
            challenge_title: challenge?.title ?? null,
            challenge_timeout: challenge?.timeout ?? null,
            challenge_body: challenge?.body ?? null,
            challenge_starter: challenge?.starter ?? null,
            challenge_test: challenge?.test ?? null,
            challenge_solution: challenge?.solution ?? null,
          },
        ]),
      );
      const lessons = level.lessons.length
        ? await cms.request(
            createItems(
              'lessons',
              level.lessons.map((lesson, i) => ({ course: course.id, sort: i + 1, status: 'published', slug: lesson.slug, title: lesson.title, body: lesson.body.replace(/^\n+/, '') })),
            ),
          )
        : [];
      const lessonId = new Map(lessons.map((lesson) => [lesson.slug, lesson.id]));
      if (level.questions.length) {
        await cms.request(
          createItems(
            'questions',
            level.questions.map((question, i) => ({
              course: course.id,
              sort: i + 1,
              qid: question.id,
              lesson: question.lesson ? lessonId.get(question.lesson) : null,
              type: question.type ?? 'single',
              question: question.question,
              options: toOptions(question),
              explanation: question.explanation,
            })),
          ),
        );
      }
      if (level.exercises.length) {
        await cms.request(createItems('exercises', level.exercises.map((exercise, i) => ({ ...exerciseFields(exercise), lesson: lessonId.get(exercise.lesson), sort: i + 1 }))));
      }
      lessonCount += lessons.length;
      exerciseCount += level.exercises.length;
      questionCount += level.questions.length;
      log(`${level.slug}：${lessons.length} 章，${level.questions.length} 题，${level.exercises.length} 道编程练习${challenge ? '，含编程挑战' : ''}`);
    }
  }
  return { lessonCount, questionCount, exerciseCount };
}

function comparable(courses) {
  return courses.map(({ lessons, ...course }) => ({
    ...course,
    lessons: lessons.map(({ sourcePath, sourceHash, ...lesson }) => lesson),
  }));
}

try {
  const raw = readContentDir(path.resolve(dir));
  buildCourses(raw);
  const existing = await cms.request(readItems('courses', { fields: ['id'], limit: 1 }));
  if (existing.length && !replace) throw new Error('内容管理系统中已有关卡；如需覆盖，请加 --replace');
  await publishImages(cms, path.resolve(dir), raw);
  const expected = buildCourses(raw);
  if (replace) await clearAll();
  const { lessonCount, questionCount, exerciseCount } = await importContent(raw);
  const actual = buildCourses(await readCms({ url: env.CMS_URL, token: env.CMS_ADMIN_TOKEN }));
  assert.deepEqual(comparable(actual), comparable(expected), '导入后读回的内容与原目录不一致');
  log(`完成：${expected.length} 个关卡，${lessonCount} 个章节，${questionCount} 道题，${exerciseCount} 道编程练习；读回校验一致`);
} catch (error) {
  console.error(`[cms-import] 失败：${cmsErrorMessage(error).slice(0, 2000)}`);
  process.exit(1);
}
