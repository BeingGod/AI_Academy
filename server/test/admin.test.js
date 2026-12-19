import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { addUser, FIXTURE_DIR, loginAs, startServer } from './helpers.js';

describe('管理后台', () => {
  let ctx;
  let admin;
  let contentDir;
  before(async () => {
    contentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'academy-content-'));
    fs.cpSync(FIXTURE_DIR, contentDir, { recursive: true });
    ctx = await startServer({ contentDir });
    await addUser(ctx.db, { username: 'root_admin', password: 'admin-pass-1', role: 'admin' });
    await addUser(ctx.db, { username: 'carol', password: 'carol-pass-1' });
    admin = await loginAs(ctx, 'root_admin', 'admin-pass-1');
  });
  after(async () => {
    await ctx.close();
    fs.rmSync(contentDir, { recursive: true, force: true });
  });

  test('未登录返回 401，普通用户返回 403', async () => {
    assert.equal((await ctx.client().get('/api/admin/users')).status, 401);
    const carol = await loginAs(ctx, 'carol', 'carol-pass-1');
    assert.equal((await carol.get('/api/admin/users')).status, 403);
    assert.equal((await carol.post('/api/admin/reindex')).status, 403);
  });

  test('用户列表不包含密码哈希', async () => {
    const res = await admin.get('/api/admin/users');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.users.map((u) => u.username),
      ['root_admin', 'carol'],
    );
    assert.ok(res.body.users.every((u) => !('password_hash' in u) && !('passwordHash' in u)));
  });

  test('创建用户：成功 201、重复 409、参数非法 400', async () => {
    const ok = await admin.post('/api/admin/users', { username: 'dave', displayName: '戴夫', password: 'dave-pass-1' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.role, 'user');
    assert.equal(ok.body.user.displayName, '戴夫');
    assert.equal((await admin.post('/api/admin/users', { username: 'DAVE', password: 'dave-pass-1' })).status, 409);
    assert.equal((await admin.post('/api/admin/users', { username: 'a b', password: 'dave-pass-1' })).status, 400);
    assert.equal((await admin.post('/api/admin/users', { username: 'erin', password: 'short' })).status, 400);
    assert.equal(
      (await admin.post('/api/admin/users', { username: 'erin', password: 'erin-pass-1', role: 'root' })).status,
      400,
    );
    assert.equal((await ctx.client().post('/api/auth/login', { username: 'dave', password: 'dave-pass-1' })).status, 200);
  });

  test('禁用用户后其会话立即失效且无法登录；启用后恢复', async () => {
    const carol = await loginAs(ctx, 'carol', 'carol-pass-1');
    const id = (await admin.get('/api/admin/users')).body.users.find((u) => u.username === 'carol').id;
    const res = await admin.patch(`/api/admin/users/${id}`, { status: 'disabled' });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.status, 'disabled');
    assert.equal((await carol.get('/api/auth/me')).body.user, null);
    const login = await ctx.client().post('/api/auth/login', { username: 'carol', password: 'carol-pass-1' });
    assert.equal(login.status, 403);
    assert.equal(login.body.error.code, 'ACCOUNT_DISABLED');
    assert.equal((await admin.patch(`/api/admin/users/${id}`, { status: 'active' })).status, 200);
    assert.equal((await ctx.client().post('/api/auth/login', { username: 'carol', password: 'carol-pass-1' })).status, 200);
  });

  test('重置密码、修改角色和显示名', async () => {
    const id = (await admin.get('/api/admin/users')).body.users.find((u) => u.username === 'carol').id;
    const res = await admin.patch(`/api/admin/users/${id}`, {
      password: 'carol-new-pass',
      role: 'admin',
      displayName: '卡罗尔',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'admin');
    assert.equal(res.body.user.displayName, '卡罗尔');
    assert.equal((await ctx.client().post('/api/auth/login', { username: 'carol', password: 'carol-pass-1' })).status, 401);
    assert.equal((await ctx.client().post('/api/auth/login', { username: 'carol', password: 'carol-new-pass' })).status, 200);
  });

  test('修改用户：不存在 404、无字段 400、不能禁用或降级自己', async () => {
    assert.equal((await admin.patch('/api/admin/users/9999', { status: 'disabled' })).status, 404);
    const self = (await admin.get('/api/admin/users')).body.users.find((u) => u.username === 'root_admin').id;
    assert.equal((await admin.patch(`/api/admin/users/${self}`, {})).status, 400);
    const res = await admin.patch(`/api/admin/users/${self}`, { status: 'disabled' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'CANNOT_MODIFY_SELF');
    assert.equal((await admin.patch(`/api/admin/users/${self}`, { role: 'user' })).status, 400);
  });

  test('索引状态与重建索引：修改 Markdown 后标题和搜索随之更新', async () => {
    const status = await admin.get('/api/admin/index');
    assert.equal(status.status, 200);
    assert.equal(status.body.index.courses, 3);
    assert.equal(status.body.index.lessons, 3);

    const file = path.join(contentDir, 'web', '01-intro.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('title: Web 简介', 'title: 网页入门'));
    fs.writeFileSync(
      path.join(contentDir, 'web', '03-grid.md'),
      '---\ntitle: 网格布局\n---\n使用 grid 布局。\n',
    );
    const res = await admin.post('/api/admin/reindex');
    assert.equal(res.status, 200);
    assert.equal(res.body.result.lessons, 4);
    assert.equal((await admin.get('/api/courses/web/lessons/intro')).body.lesson.title, '网页入门');
    assert.equal((await admin.get('/api/search?q=grid')).body.results[0].lesson.slug, 'grid');
  });

  test('内容有误时重建索引返回 422，旧索引保持可用', async () => {
    fs.writeFileSync(path.join(contentDir, 'web', '04-broken.md'), '---\nfoo: bar\n---\n缺少标题\n');
    const res = await admin.post('/api/admin/reindex');
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'REINDEX_FAILED');
    assert.equal((await admin.get('/api/courses/web')).body.course.lessons.length, 3);
    fs.rmSync(path.join(contentDir, 'web', '04-broken.md'));
  });
});
