import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT_DIR } from '../src/config.js';
import { loadContent } from '../src/content/indexer.js';

const LEVELS = [
  'python-basics',
  'python-advanced',
  'data-analysis',
  'ml-math',
  'machine-learning',
  'deep-learning',
  'llm',
  'agent',
];
const CHALLENGE_LEVELS = ['python-basics', 'python-advanced', 'data-analysis', 'ml-math', 'machine-learning', 'deep-learning'];

test('正式教程内容可以建索引，且满足验收标准', () => {
  const courses = loadContent(path.join(ROOT_DIR, 'content'));
  assert.deepEqual(courses.map((c) => c.slug), LEVELS);
  for (const course of courses) {
    assert.equal(course.status, 'open', `${course.slug} 应已开放`);
    assert.ok(course.lessons.length >= 6, `${course.slug} 至少 6 章`);
    const examples = course.lessons.reduce((sum, lesson) => sum + lesson.examples.length, 0);
    assert.ok(examples >= 3, `${course.slug} 至少 3 个实例，实际 ${examples}`);
    const pool = course.questions.filter((q) => !q.lessonSlug);
    assert.ok(pool.length >= 10, `${course.slug} 闯关题库至少 10 题，实际 ${pool.length}`);
    for (const lesson of course.lessons) {
      assert.ok(
        course.questions.some((q) => q.lessonSlug === lesson.slug),
        `${course.slug}/${lesson.slug} 缺少章末练习`,
      );
    }
    if (CHALLENGE_LEVELS.includes(course.slug)) assert.ok(course.challenge, `${course.slug} 需要编程挑战`);
    else assert.equal(course.challenge, null, `${course.slug} 只讲概念，不设编程挑战`);
  }
});
