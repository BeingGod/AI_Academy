import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { addUser, loginAs, startServer } from './helpers.js';

describe('登录鉴权', () => {
  let ctx;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'alice', password: 'alice-pass-1' });
    await addUser(ctx.db, { username: 'locky', password: 'locky-pass-1' });
  });
  after(() => ctx.close());

  test('未登录时 /api/auth/me 返回 null', async () => {
    const res = await ctx.client().get('/api/auth/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.user, null);
  });

  test('登录成功设置 HttpOnly Cookie，并能获取当前用户', async () => {
    const client = ctx.client();
    const res = await client.post('/api/auth/login', { username: 'ALICE', password: 'alice-pass-1' });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.username, 'alice');
    assert.equal(res.body.user.password_hash, undefined);
    assert.match(res.setCookie[0], /HttpOnly/);
    assert.match(res.setCookie[0], /SameSite=Lax/);
    const me = await client.get('/api/auth/me');
    assert.equal(me.body.user.username, 'alice');
  });

  test('用户名或密码错误返回 401，提示一致', async () => {
    const wrong = await ctx.client().post('/api/auth/login', { username: 'alice', password: 'wrong-pass' });
    const missing = await ctx.client().post('/api/auth/login', { username: 'nobody', password: 'wrong-pass' });
    assert.equal(wrong.status, 401);
    assert.equal(missing.status, 401);
    assert.equal(wrong.body.error.message, missing.body.error.message);
  });

  test('缺少字段返回 400', async () => {
    const res = await ctx.client().post('/api/auth/login', { username: 'alice' });
    assert.equal(res.status, 400);
  });

  test('非 JSON 请求返回 415，跨站 Origin 返回 403', async () => {
    const form = await ctx.client().post('/api/auth/login', 'username=alice&password=alice-pass-1', {
      'content-type': 'application/x-www-form-urlencoded',
    });
    assert.equal(form.status, 415);
    const cross = await ctx.client().post(
      '/api/auth/login',
      { username: 'alice', password: 'alice-pass-1' },
      { origin: 'http://evil.example' },
    );
    assert.equal(cross.status, 403);
    assert.equal(cross.body.error.code, 'CROSS_ORIGIN');
  });

  test('非法 JSON 返回 400', async () => {
    const res = await ctx.client().post('/api/auth/login', '{bad json');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_JSON');
  });

  test('退出后会话失效', async () => {
    const client = await loginAs(ctx, 'alice', 'alice-pass-1');
    const cookie = client.cookie;
    const res = await client.post('/api/auth/logout');
    assert.equal(res.status, 200);
    client.cookie = cookie;
    assert.equal((await client.get('/api/auth/me')).body.user, null);
    assert.equal((await client.post('/api/auth/logout')).status, 401);
  });

  test('修改密码：旧密码错误返回 400；成功后其他会话失效', async () => {
    const other = await loginAs(ctx, 'alice', 'alice-pass-1');
    const client = await loginAs(ctx, 'alice', 'alice-pass-1');
    const wrong = await client.post('/api/auth/password', { oldPassword: 'nope-nope', newPassword: 'alice-pass-2' });
    assert.equal(wrong.status, 400);
    const short = await client.post('/api/auth/password', { oldPassword: 'alice-pass-1', newPassword: 'short' });
    assert.equal(short.status, 400);
    const ok = await client.post('/api/auth/password', { oldPassword: 'alice-pass-1', newPassword: 'alice-pass-2' });
    assert.equal(ok.status, 200);
    assert.equal((await client.get('/api/auth/me')).body.user.username, 'alice');
    assert.equal((await other.get('/api/auth/me')).body.user, null);
    assert.equal((await ctx.client().post('/api/auth/login', { username: 'alice', password: 'alice-pass-2' })).status, 200);
  });

  test('未登录修改密码返回 401', async () => {
    const res = await ctx.client().post('/api/auth/password', { oldPassword: 'x', newPassword: 'yyyyyyyy' });
    assert.equal(res.status, 401);
  });

  test('连续 5 次密码错误后账号被锁定', async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await ctx.client().post('/api/auth/login', { username: 'locky', password: 'bad-password' });
      assert.equal(res.status, 401);
    }
    const locked = await ctx.client().post('/api/auth/login', { username: 'locky', password: 'locky-pass-1' });
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error.code, 'ACCOUNT_LOCKED');
  });
});

describe('登录频率限制', () => {
  let ctx;
  before(async () => {
    ctx = await startServer({ loginRateLimit: 3 });
  });
  after(() => ctx.close());

  test('同一 IP 超过次数返回 429', async () => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await ctx.client().post('/api/auth/login', { username: 'x', password: 'y' })).status, 401);
    }
    const res = await ctx.client().post('/api/auth/login', { username: 'x', password: 'y' });
    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'TOO_MANY_REQUESTS');
  });
});
