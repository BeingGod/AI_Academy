import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { startServer } from './helpers.js';

describe('公开教程接口', () => {
  let ctx;
  let client;
  before(async () => {
    ctx = await startServer();
    client = ctx.client();
  });
  after(() => ctx.close());

  test('GET /api/health', async () => {
    const res = await client.get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: true });
  });

  test('GET /api/path 返回阶段、关卡与首章', async () => {
    const res = await client.get('/api/path');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.stages.map((c) => c.name),
      ['前端', '后端'],
    );
    const web = res.body.stages[0].levels[0];
    assert.equal(web.slug, 'web');
    assert.equal(web.firstLesson, 'intro');
    assert.equal(web.lessonCount, 2);
  });

  test('GET /api/courses/:course 返回章节目录', async () => {
    const res = await client.get('/api/courses/web');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.course.lessons.map((l) => l.slug),
      ['intro', 'table'],
    );
  });

  test('GET /api/courses/:course 不存在返回 404', async () => {
    const res = await client.get('/api/courses/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  test('GET 章节：HTML、实例、上一篇/下一篇', async () => {
    const res = await client.get('/api/courses/web/lessons/table');
    assert.equal(res.status, 200);
    const { lesson } = res.body;
    assert.equal(lesson.title, '表格与布局');
    assert.equal(lesson.prev.slug, 'intro');
    assert.equal(lesson.next, null);
    assert.deepEqual(lesson.examples, [
      { n: 1, lang: 'html' },
      { n: 2, lang: 'js' },
    ]);
    assert.match(lesson.html, /href="\/try\/web\/table\/1"/);
    assert.match(lesson.html, /&lt;table&gt;/);
    assert.doesNotMatch(lesson.html, /<table>/);
  });

  test('GET 章节不存在返回 404', async () => {
    const res = await client.get('/api/courses/web/lessons/nope');
    assert.equal(res.status, 404);
  });

  test('GET 实例返回代码', async () => {
    const res = await client.get('/api/courses/py/lessons/hello/examples/1');
    assert.equal(res.status, 200);
    assert.equal(res.body.example.lang, 'python');
    assert.equal(res.body.example.code, 'print("hello")');
    assert.equal(res.body.example.lesson.title, '第一个程序');
  });

  test('GET 实例编号越界或非法返回 404', async () => {
    assert.equal((await client.get('/api/courses/py/lessons/hello/examples/9')).status, 404);
    assert.equal((await client.get('/api/courses/py/lessons/hello/examples/abc')).status, 404);
  });

  test('搜索两个字的中文关键词（LIKE）', async () => {
    const res = await client.get(`/api/search?q=${encodeURIComponent('表格')}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.results[0].lesson.slug, 'table');
    assert.match(res.body.results[0].snippet, /<mark>表格<\/mark>/);
  });

  test('搜索三个字符以上的关键词（FTS5）并转义 HTML', async () => {
    const res = await client.get('/api/search?q=table');
    assert.equal(res.status, 200);
    assert.equal(res.body.results.length, 1);
    assert.match(res.body.results[0].snippet, /&lt;<mark>table<\/mark>&gt;/);

    const flex = await client.get('/api/search?q=flex');
    assert.equal(flex.body.results[0].lesson.slug, 'table');

    const list = await client.get(`/api/search?q=${encodeURIComponent('列表')}`);
    assert.equal(list.body.results[0].course.slug, 'py');
  });

  test('搜索特殊字符不报错', async () => {
    const res = await client.get(`/api/search?q=${encodeURIComponent('"a" OR %_')}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.results, []);
  });

  test('搜索关键词为空或过长返回 400', async () => {
    assert.equal((await client.get('/api/search?q=')).status, 400);
    assert.equal((await client.get(`/api/search?q=${'a'.repeat(51)}`)).status, 400);
  });

  test('未知接口返回 JSON 404', async () => {
    const res = await client.get('/api/unknown');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  test('外部链接在新标签页打开', async () => {
    const res = await client.get('/api/courses/py/lessons/hello');
    assert.equal(res.status, 200);
    assert.match(res.body.lesson.html, /<a href="https:\/\/docs\.python\.org\/zh-cn\/3\/tutorial\/datastructures\.html" target="_blank" rel="noopener noreferrer">/);
  });
});
