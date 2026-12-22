import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import express from 'express';
import { buildCourses } from '../src/content/indexer.js';
import { splitChallenge } from '../src/content/markdown.js';
import { readCms, readContentDir } from '../src/content/sources.js';
import { addUser, FIXTURE_DIR, loginAs, startServer } from './helpers.js';

const TOKEN = 'test-cms-token';
const SECRET = 'test-webhook-secret';

function sampleData() {
  return {
    stages: [
      { id: 2, sort: 2, name: '后端', summary: '阶段二' },
      { id: 1, sort: 1, name: '前端', summary: '阶段一' },
    ],
    courses: [
      {
        id: 10,
        stage: 2,
        sort: 1,
        slug: 'py',
        title: 'Py 教程',
        icon: 'P',
        color: null,
        summary: 'Python 关卡',
        badge: '蛇语者',
        runner: 'python',
        coming_soon: false,
        outline: null,
        quiz_size: 2,
        quiz_pass: 1,
        challenge_title: '求和',
        challenge_timeout: 5,
        challenge_body: '写一个函数 `add(a, b)`。',
        challenge_starter: 'def add(a, b):\n    pass\n',
        challenge_test: 'assert add(1, 2) == 3',
        challenge_solution: 'def add(a, b):\n    return a + b',
      },
      { id: 11, stage: 1, sort: 1, slug: 'web', title: 'Web 教程', icon: 'W', summary: '即将开放', badge: '网页学徒', coming_soon: true, outline: ['大纲一'] },
    ],
    lessons: [
      { id: 100, course: 10, sort: 2, status: 'published', slug: 'loops', title: '循环', body: '## for 循环\n\n```python try\nfor i in range(3):\n    print(i)\n```\n' },
      { id: 101, course: 10, sort: 1, status: 'published', slug: 'hello', title: '你好', body: '# 你好\n\n第一个程序。' },
      { id: 102, course: 10, sort: 3, status: 'draft', slug: 'draft', title: '草稿', body: '还没写完' },
    ],
    questions: [
      { id: 1, course: 10, sort: 1, qid: 'q1', lesson: null, type: 'single', question: '输出函数？', options: [{ text: 'echo' }, { text: 'print', correct: true }], explanation: 'print。' },
      { id: 2, course: 10, sort: 2, qid: 'q2', lesson: null, type: 'multi', question: '哪些是容器？', options: [{ text: 'list', correct: true }, { text: 'int' }, { text: 'dict', correct: true }], explanation: '列表和字典。' },
      { id: 3, course: 10, sort: 3, qid: 'q3', lesson: 101, type: 'single', question: '第一章练习', options: [{ text: '对', correct: true }, { text: '错' }], explanation: '对。' },
      { id: 4, course: 10, sort: 4, qid: 'q4', lesson: 102, type: 'single', question: '草稿章节的练习', options: [{ text: '对', correct: true }, { text: '错' }], explanation: '对。' },
    ],
    exercises: [
      { id: 1, lesson: 100, sort: 1, eid: 'loops-1', title: '数数', difficulty: 'hard', timeout: 3, body: '给 `n` 赋值。', starter: 'n = 0\n', test: 'assert n == 3', solution: 'n = 3' },
      { id: 2, lesson: 102, sort: 2, eid: 'draft-1', title: '草稿章节的编程练习', body: '略', starter: 'pass', test: 'assert False', solution: 'pass' },
    ],
  };
}

async function startFakeCms() {
  const state = { data: sampleData(), limited: 0 };
  const app = express();
  app.get('/items/:collection', (req, res) => {
    if (state.limited > 0) {
      state.limited -= 1;
      return res.status(429).set('retry-after', '1').json({ errors: [{ message: 'Too many requests' }] });
    }
    if (req.get('authorization') !== `Bearer ${TOKEN}`) return res.status(401).json({ errors: [{ message: '令牌无效' }] });
    res.json({ data: structuredClone(state.data[req.params.collection] ?? []) });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    state,
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('内容管理系统来源', () => {
  let fake;
  before(async () => {
    fake = await startFakeCms();
  });
  after(() => fake.close());

  test('按阶段与排序读取；草稿章节及其练习不发布；选项勾选转换为答案；编程挑战取独立字段', async () => {
    const courses = buildCourses(await readCms({ url: fake.url, token: TOKEN }));
    assert.deepEqual(courses.map((course) => [course.slug, course.status, course.level]), [['web', 'soon', 1], ['py', 'open', 2]]);
    assert.deepEqual(courses[0].outline, ['大纲一']);
    const py = courses[1];
    assert.equal(py.category, '后端');
    assert.equal(py.color, '#056de8');
    assert.deepEqual(py.lessons.map((lesson) => lesson.slug), ['hello', 'loops']);
    assert.equal(py.lessons[1].examples.length, 1);
    assert.equal(py.lessons[0].sourcePath, 'cms:lessons/101');
    assert.deepEqual(py.questions.map((q) => [q.qid, q.lessonSlug, q.answer]), [['q1', null, [1]], ['q2', null, [0, 2]], ['q3', 'hello', [0]]]);
    assert.deepEqual(py.exercises.map(({ eid, lessonSlug, difficulty, timeoutMs, starter }) => [eid, lessonSlug, difficulty, timeoutMs, starter]), [['loops-1', 'loops', 'hard', 3000, 'n = 0']]);
    assert.equal(py.challenge.title, '求和');
    assert.equal(py.challenge.starter, 'def add(a, b):\n    pass');
    assert.equal(py.challenge.timeoutMs, 5000);
    assert.match(py.challenge.html, /<code>add\(a, b\)<\/code>/);
  });

  test('被限流时等待后重试', async () => {
    fake.state.limited = 2;
    const courses = buildCourses(await readCms({ url: fake.url, token: TOKEN }));
    assert.equal(fake.state.limited, 0);
    assert.equal(courses.length, 2);
  });

  test('单选题勾选了多个正确选项时报错', async () => {
    fake.state.data.questions[0].options[0].correct = true;
    await assert.rejects(readCms({ url: fake.url, token: TOKEN }).then(buildCourses), /q1 是单选题，必须恰好有 1 个正确选项/);
    fake.state.data = sampleData();
  });

  test('令牌错误时报错', async () => {
    await assert.rejects(readCms({ url: fake.url, token: 'wrong' }), (error) => error?.errors?.[0]?.message === '令牌无效');
  });
});

describe('内容管理系统 Webhook 与索引状态', () => {
  let fake;
  let ctx;
  let admin;
  before(async () => {
    fake = await startFakeCms();
    ctx = await startServer({ cms: { url: fake.url, token: TOKEN, webhookSecret: SECRET } });
    await addUser(ctx.db, { username: 'root_admin', password: 'admin-pass-1', role: 'admin' });
    admin = await loginAs(ctx, 'root_admin', 'admin-pass-1');
  });
  after(async () => {
    await ctx.close();
    await fake.close();
  });

  test('启动时从内容管理系统建索引', async () => {
    const res = await admin.get('/api/admin/index');
    assert.equal(res.body.index.source, 'cms');
    assert.equal(res.body.index.courses, 2);
    assert.equal(res.body.index.lessons, 2);
    assert.equal(res.body.index.lastError, null);
  });

  test('Webhook 签名错误返回 401；签名正确时防抖后自动重建索引', async () => {
    const client = ctx.client();
    assert.equal((await client.post('/api/cms/webhook', { collection: 'lessons' })).status, 401);
    assert.equal((await client.post('/api/cms/webhook', { collection: 'lessons' }, { 'x-cms-secret': 'nope' })).status, 401);

    fake.state.data.lessons[2].status = 'published';
    const res = await client.post('/api/cms/webhook', { collection: 'lessons', event: 'items.update' }, { 'x-cms-secret': SECRET });
    assert.equal(res.status, 202);
    for (let i = 0; i < 50 && (await admin.get('/api/admin/index')).body.index.lessons !== 3; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal((await admin.get('/api/courses/py/lessons/draft')).body.lesson.title, '草稿');
  });

  test('内容有误时重建失败，旧索引保留，后台显示失败原因；修正后清除', async () => {
    fake.state.data.lessons[0].title = '';
    const res = await admin.post('/api/admin/reindex');
    assert.equal(res.status, 422);
    const status = (await admin.get('/api/admin/index')).body.index;
    assert.equal(status.lessons, 3);
    assert.match(status.lastError.message, /title 不能为空/);
    assert.ok(status.lastError.at > 0);

    fake.state.data = sampleData();
    assert.equal((await admin.post('/api/admin/reindex')).status, 200);
    assert.equal((await admin.get('/api/admin/index')).body.index.lastError, null);
  });
});

test('拆分编程挑战：题面与三段代码分开后，渲染结果与原文件一致', () => {
  const raw = readContentDir(FIXTURE_DIR);
  const source = fs.readFileSync(path.join(FIXTURE_DIR, 'py', 'challenge.md'), 'utf8').split('---\n').slice(2).join('---\n');
  const split = splitChallenge(source);
  assert.equal(split.body, '写一个函数 `add(a, b)`，返回两数之和。');
  assert.equal(split.test, 'assert add(1, 2) == 3, "add(1, 2) 应该等于 3"');
  const py = raw.stages[1].levels[0];
  const original = buildCourses(raw)[1].challenge;
  py.challenge = { ...py.challenge, ...split };
  assert.deepEqual(buildCourses(raw)[1].challenge, original);
});
