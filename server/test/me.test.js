import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { addUser, loginAs, startServer } from './helpers.js';

describe('学习进度与收藏', () => {
  let ctx;
  let client;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'bob', password: 'bob-pass-12' });
    client = await loginAs(ctx, 'bob', 'bob-pass-12');
  });
  after(() => ctx.close());

  test('未登录访问返回 401', async () => {
    const anon = ctx.client();
    assert.equal((await anon.get('/api/me/progress')).status, 401);
    assert.equal((await anon.put('/api/me/bookmarks/web/intro')).status, 401);
  });

  test('标记和取消学习进度', async () => {
    assert.equal((await client.put('/api/me/progress/web/intro')).status, 200);
    assert.equal((await client.put('/api/me/progress/web/intro')).status, 200);
    let res = await client.get('/api/me/progress');
    assert.deepEqual(
      res.body.progress.map((p) => `${p.course}/${p.lesson}`),
      ['web/intro'],
    );
    assert.equal((await client.del('/api/me/progress/web/intro')).status, 200);
    res = await client.get('/api/me/progress');
    assert.deepEqual(res.body.progress, []);
  });

  test('标记不存在的章节返回 404', async () => {
    assert.equal((await client.put('/api/me/progress/web/nope')).status, 404);
    assert.equal((await client.put('/api/me/bookmarks/nope/intro')).status, 404);
  });

  test('收藏带教程和章节标题', async () => {
    assert.equal((await client.put('/api/me/bookmarks/py/hello')).status, 200);
    const res = await client.get('/api/me/bookmarks');
    assert.equal(res.body.bookmarks.length, 1);
    assert.equal(res.body.bookmarks[0].course.title, 'Py 教程');
    assert.equal(res.body.bookmarks[0].lesson.title, '第一个程序');
    assert.equal((await client.del('/api/me/bookmarks/py/hello')).status, 200);
    assert.deepEqual((await client.get('/api/me/bookmarks')).body.bookmarks, []);
  });

  test('写操作缺少 JSON Content-Type 返回 415', async () => {
    const res = await client.request('PUT', '/api/me/progress/web/intro', undefined, {});
    assert.equal(res.status, 415);
  });
});
