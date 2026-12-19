import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { getMeta } from '../src/db.js';
import { addUser, loginAs, startServer } from './helpers.js';

describe('登录鉴权', () => {
  let ctx;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'alice', password: 'alice-pass-1' });
    await addUser(ctx.db, { username: 'locky', password: 'locky-pass-1' });
    await addUser(ctx.db, { username: 'jwt_user', password: 'jwt-pass-1' });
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

  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const forge = (header, claims, secret) => {
    const unsigned = `${b64(header)}.${b64(claims)}`;
    const signature = secret ? crypto.createHmac('sha256', secret).update(unsigned).digest('base64url') : '';
    return `${unsigned}.${signature}`;
  };
  const tokenOf = (client) => client.cookie.slice('token='.length);
  const bearerMe = (token) => ctx.client().get('/api/auth/me', { authorization: `Bearer ${token}` });

  test('JWT：令牌为 HS256 三段式，载荷只含用户编号与有效期等声明', async () => {
    const client = await loginAs(ctx, 'jwt_user', 'jwt-pass-1');
    const [header, payload, signature] = tokenOf(client).split('.');
    assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), { alg: 'HS256', typ: 'JWT' });
    const claims = JSON.parse(Buffer.from(payload, 'base64url'));
    assert.deepEqual(Object.keys(claims).sort(), ['exp', 'iat', 'jti', 'sub', 'tv']);
    assert.equal(claims.exp - claims.iat, 7 * 24 * 60 * 60);
    assert.ok(signature.length > 0);
  });

  test('JWT：支持 Authorization: Bearer 请求头', async () => {
    const client = await loginAs(ctx, 'jwt_user', 'jwt-pass-1');
    assert.equal((await bearerMe(tokenOf(client))).body.user.username, 'jwt_user');
  });

  test('JWT：篡改、alg=none、过期、错误密钥的令牌一律无效', async () => {
    const client = await loginAs(ctx, 'jwt_user', 'jwt-pass-1');
    const [header, payload, signature] = tokenOf(client).split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url'));
    const secret = getMeta(ctx.db, 'jwt_secret');
    const now = Math.floor(Date.now() / 1000);
    const admin = ctx.db.prepare("SELECT id FROM users WHERE username = 'jwt_user'").get();
    const cases = [
      `${header}.${b64({ ...claims, sub: String(admin.id + 999) })}.${signature}`,
      forge({ alg: 'none', typ: 'JWT' }, claims, null),
      forge({ alg: 'HS256', typ: 'JWT' }, { ...claims, iat: now - 100, exp: now - 1 }, secret),
      forge({ alg: 'HS256', typ: 'JWT' }, claims, 'x'.repeat(48)),
      'not-a-jwt',
    ];
    for (const token of cases) assert.equal((await bearerMe(token)).body.user, null, token);
    assert.equal((await bearerMe(forge({ alg: 'HS256', typ: 'JWT' }, claims, secret))).body.user.username, 'jwt_user');
  });

  test('JWT：退出后令牌被吊销，改密后旧令牌全部失效', async () => {
    const first = await loginAs(ctx, 'jwt_user', 'jwt-pass-1');
    const second = await loginAs(ctx, 'jwt_user', 'jwt-pass-1');
    const firstToken = tokenOf(first);
    const secondToken = tokenOf(second);
    await first.post('/api/auth/logout');
    assert.equal((await bearerMe(firstToken)).body.user, null);
    assert.equal((await bearerMe(secondToken)).body.user.username, 'jwt_user');
    const changed = await second.post('/api/auth/password', { oldPassword: 'jwt-pass-1', newPassword: 'jwt-pass-2' });
    assert.equal(changed.status, 200);
    assert.equal((await bearerMe(secondToken)).body.user, null);
    assert.equal((await bearerMe(tokenOf(second))).body.user.username, 'jwt_user');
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
