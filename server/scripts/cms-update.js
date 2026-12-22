// 用本地教程目录增量更新内容管理系统：按 slug / 编号匹配，只改有差异的章节正文、编程练习和编程挑战，不删除任何内容，不动测验题。
// 用法（workstation）：deploy/deploy.sh cms-update <容器内目录> [关卡 slug ...] [--base <容器内目录>] [--apply]
//   默认只列出将要做的修改；加 --apply 才写入。
//   --base 指向修改前导出的目录：如果线上章节已和它不同（有人在后台改过），就停止，避免覆盖。
import path from 'node:path';
import { createItems, readItems, updateItem } from '@directus/sdk';
import { cmsErrorMessage, createCmsClient } from '../src/cms/client.js';
import { publishImages } from '../src/cms/images.js';
import { exerciseFields } from '../src/cms/schema.js';
import { buildCourses } from '../src/content/indexer.js';
import { splitChallenge } from '../src/content/markdown.js';
import { readCms, readContentDir } from '../src/content/sources.js';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const baseIndex = args.indexOf('--base');
const baseDir = baseIndex >= 0 ? args.splice(baseIndex, 2)[1] : null;
const [dir, ...only] = args.filter((arg) => !arg.startsWith('--'));
if (!dir || (baseIndex >= 0 && !baseDir)) {
  console.error('用法：node scripts/cms-update.js <教程目录> [关卡 slug ...] [--base <目录>] [--apply]');
  process.exit(2);
}

const env = process.env;
const cms = createCmsClient(env.CMS_URL, env.CMS_ADMIN_TOKEN);
const log = (message) => console.log(`[cms-update] ${message}`);
const clean = (value) => (typeof value === 'string' ? value.trim() : (value ?? null));

const changed = (current, next) => Object.fromEntries(Object.entries(next).filter(([key, value]) => clean(current[key]) !== clean(value)));
const levelsOf = (raw) => raw.stages.flatMap((stage) => stage.levels).filter((level) => !level.comingSoon && (!only.length || only.includes(level.slug)));
const readAll = (collection) => cms.request(readItems(collection, { fields: ['*'], limit: -1 }));

function challengeFields(challenge) {
  const parts = splitChallenge(challenge.body);
  return {
    challenge_title: challenge.title,
    challenge_timeout: challenge.timeout ?? 20,
    challenge_body: parts.body,
    challenge_starter: parts.starter,
    challenge_test: parts.test,
    challenge_solution: parts.solution,
  };
}

async function plan(raw, base) {
  const [courses, lessons, exercises] = await Promise.all([readAll('courses'), readAll('lessons'), readAll('exercises')]);
  const updates = [];
  const creates = [];
  for (const level of levelsOf(raw)) {
    const course = courses.find((item) => item.slug === level.slug);
    if (!course) throw new Error(`内容管理系统中没有关卡 ${level.slug}`);
    const baseLevel = base?.find((item) => item.slug === level.slug);
    const lessonId = new Map();
    for (const lesson of level.lessons) {
      const current = lessons.find((item) => item.course === course.id && item.slug === lesson.slug);
      if (!current) throw new Error(`内容管理系统中没有章节 ${level.slug}/${lesson.slug}`);
      lessonId.set(lesson.slug, current.id);
      const next = changed(current, { title: lesson.title, body: lesson.body.trim() });
      if (!Object.keys(next).length) continue;
      const before = baseLevel?.lessons.find((item) => item.slug === lesson.slug);
      if (base && clean(before?.body) !== clean(current.body)) throw new Error(`章节 ${level.slug}/${lesson.slug} 在导出之后被修改过，请先合并`);
      updates.push(['lessons', current.id, next, `${level.slug}/${lesson.slug}`]);
    }
    if (level.challenge) {
      const next = changed(course, challengeFields(level.challenge));
      if (Object.keys(next).length) updates.push(['courses', course.id, next, `${level.slug} 编程挑战（${Object.keys(next).join('、')}）`]);
    }
    const ids = new Set(lessons.filter((item) => item.course === course.id).map((item) => item.id));
    for (const [i, exercise] of level.exercises.entries()) {
      const fields = { ...exerciseFields(exercise), lesson: lessonId.get(exercise.lesson), sort: i + 1 };
      const current = exercises.find((item) => ids.has(item.lesson) && item.eid === exercise.id);
      if (!current) {
        creates.push(fields);
        continue;
      }
      const next = changed(current, fields);
      if (Object.keys(next).length) updates.push(['exercises', current.id, next, `${level.slug} 编程练习 ${exercise.id}`]);
    }
  }
  return { updates, creates };
}

try {
  const raw = readContentDir(path.resolve(dir));
  buildCourses(raw);
  const base = baseDir ? levelsOf(readContentDir(path.resolve(baseDir))) : null;
  await plan(raw, base);
  raw.stages.forEach((stage) => {
    stage.levels = stage.levels.filter((level) => !only.length || only.includes(level.slug));
  });
  const images = await publishImages(cms, path.resolve(dir), raw, { dryRun: !apply });
  const { updates, creates } = await plan(raw, base);
  log(`图片 ${images.used} 张（新上传 ${images.uploaded} 张），更新 ${updates.length} 项，新增编程练习 ${creates.length} 道`);
  for (const [, , , label] of updates) log(`  更新 ${label}`);
  if (!apply) {
    log('以上为预览，没有写入；加 --apply 执行');
  } else {
    for (const [collection, id, fields] of updates) await cms.request(updateItem(collection, id, fields));
    if (creates.length) await cms.request(createItems('exercises', creates));
    const rest = await plan(raw, null);
    if (rest.updates.length || rest.creates.length) throw new Error('写入后读回的内容与目录不一致');
    buildCourses(await readCms({ url: env.CMS_URL, token: env.CMS_ADMIN_TOKEN }));
    log('完成；读回校验一致');
  }
} catch (error) {
  console.error(`[cms-update] 失败：${cmsErrorMessage(error).slice(0, 2000)}`);
  process.exit(1);
}
