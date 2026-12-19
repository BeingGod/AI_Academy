import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { addUser, loginAs, startServer } from './helpers.js';

function fakeMailer() {
  const sent = [];
  return {
    sent,
    configured: true,
    fail: false,
    async send(message) {
      if (this.fail) throw new Error('smtp down');
      sent.push(message);
    },
    lastCode(to) {
      const message = sent.filter((m) => m.to === to).at(-1);
      return message?.text.match(/验证码为：(\d{6})/)?.[1] ?? null;
    },
  };
}

const form = (overrides = {}) => ({
  username: 'newbie',
  displayName: '新同学',
  email: 'newbie@example.com',
  password: 'Learn-2-code!',
  ...overrides,
});

describe('邮箱验证码注册', () => {
  let ctx;
  let mailer;
  before(async () => {
    mailer = fakeMailer();
    ctx = await startServer({ mailer });
    await addUser(ctx.db, { username: 'alice', password: 'alice-pass-1' });
  });
  after(() => ctx.close());
  beforeEach(() => {
    mailer.fail = false;
    ctx.db.exec('DELETE FROM email_codes');
  });

  async function sendCode(email) {
    return ctx.client().post('/api/auth/register/code', { email });
  }

  test('注册状态接口返回已开放', async () => {
    const res = await ctx.client().get('/api/auth/registration');
    assert.equal(res.status, 200);
    assert.equal(res.body.enabled, true);
    assert.equal(res.body.emailCodeCooldown, 60);
  });

  test('发送验证码 → 注册成功，自动登录，角色固定为学员', async () => {
    const sent = await sendCode('Newbie@Example.com');
    assert.equal(sent.status, 200);
    const code = mailer.lastCode('newbie@example.com');
    assert.match(code, /^\d{6}$/);
    assert.match(mailer.sent.at(-1).subject, /注册验证码/);

    const client = ctx.client();
    const res = await client.post('/api/auth/register', { ...form(), code, role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.username, 'newbie');
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.email, 'newbie@example.com');
    assert.equal(res.body.user.registeredVia, 'self');
    assert.ok(res.body.user.lastLoginAt);
    assert.match(res.setCookie[0], /HttpOnly/);
    const me = await client.get('/api/auth/me');
    assert.equal(me.body.user.username, 'newbie');

    const reuse = await ctx.client().post('/api/auth/register', { ...form({ username: 'newbie2' }), code });
    assert.equal(reuse.status, 400);
    assert.equal(reuse.body.error.code, 'CODE_INVALID');

    const login = await loginAs(ctx, 'newbie', 'Learn-2-code!');
    assert.ok(login.cookie);
  });

  test('已注册邮箱：接口同样返回成功，但只发提醒邮件、不发验证码', async () => {
    const res = await sendCode('newbie@example.com');
    assert.equal(res.status, 200);
    const message = mailer.sent.at(-1);
    assert.match(message.subject, /已注册/);
    assert.equal(message.to, 'newbie@example.com');
    assert.ok(!message.text.includes('验证码为'));
  });

  test('60 秒内重复发送返回 429 并给出等待时间', async () => {
    assert.equal((await sendCode('cool@example.com')).status, 200);
    const again = await sendCode('cool@example.com');
    assert.equal(again.status, 429);
    assert.equal(again.body.error.code, 'CODE_COOLDOWN');
    assert.ok(Number(again.headers.get('retry-after')) > 0);
  });

  test('同一邮箱每小时最多 5 次', async () => {
    const now = Date.now();
    const insert = ctx.db.prepare(
      `INSERT INTO email_codes (email, purpose, code_hash, created_at, expires_at) VALUES (?, 'register', 'x', ?, ?)`,
    );
    for (let i = 0; i < 5; i += 1) insert.run('busy@example.com', now - (10 + i) * 60_000, now);
    const res = await sendCode('busy@example.com');
    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'TOO_MANY_REQUESTS');
  });

  test('验证码错误计次，错满 5 次后正确的码也失效', async () => {
    await sendCode('typo@example.com');
    const code = mailer.lastCode('typo@example.com');
    const wrong = code === '000000' ? '111111' : '000000';
    const body = form({ username: 'typo_user', email: 'typo@example.com' });
    const first = await ctx.client().post('/api/auth/register', { ...body, code: wrong });
    assert.equal(first.status, 400);
    assert.match(first.body.error.message, /还可以再试 4 次/);
    for (let i = 0; i < 4; i += 1) await ctx.client().post('/api/auth/register', { ...body, code: wrong });
    const right = await ctx.client().post('/api/auth/register', { ...body, code });
    assert.equal(right.status, 400);
    assert.equal(right.body.error.code, 'CODE_INVALID');
  });

  test('过期的验证码无效；验证码不能用于其他邮箱；重新获取后旧码作废', async () => {
    await sendCode('late@example.com');
    const code = mailer.lastCode('late@example.com');
    const other = await ctx.client().post('/api/auth/register', {
      ...form({ username: 'other_one', email: 'other@example.com' }),
      code,
    });
    assert.equal(other.status, 400);

    ctx.db.prepare('UPDATE email_codes SET expires_at = ? WHERE email = ?').run(Date.now() - 1, 'late@example.com');
    const expired = await ctx.client().post('/api/auth/register', {
      ...form({ username: 'late_user', email: 'late@example.com' }),
      code,
    });
    assert.equal(expired.status, 400);

    ctx.db.exec('DELETE FROM email_codes');
    await sendCode('late@example.com');
    const oldCode = mailer.lastCode('late@example.com');
    ctx.db.prepare('UPDATE email_codes SET created_at = created_at - 120000').run();
    await sendCode('late@example.com');
    const newCode = mailer.lastCode('late@example.com');
    if (oldCode !== newCode) {
      const stale = await ctx.client().post('/api/auth/register', {
        ...form({ username: 'late_user', email: 'late@example.com' }),
        code: oldCode,
      });
      assert.equal(stale.status, 400);
    }
    const ok = await ctx.client().post('/api/auth/register', {
      ...form({ username: 'late_user', email: 'late@example.com' }),
      code: newCode,
    });
    assert.equal(ok.status, 201);
  });

  test('字段校验：保留用户名、弱密码、密码含用户名、非法邮箱、用户名已占用', async () => {
    const cases = [
      [{ username: 'admin' }, 'RESERVED_USERNAME'],
      [{ username: 'Root' }, 'RESERVED_USERNAME'],
      [{ username: 'ab' }, 'INVALID_USERNAME'],
      [{ password: '12345678' }, 'WEAK_PASSWORD'],
      [{ password: 'aaaaaaaaaa' }, 'WEAK_PASSWORD'],
      [{ username: 'student01', password: 'student01-pw' }, 'WEAK_PASSWORD'],
      [{ password: 'short' }, 'INVALID_PASSWORD'],
      [{ email: 'not-an-email' }, 'INVALID_EMAIL'],
      [{ email: 'a@b' }, 'INVALID_EMAIL'],
    ];
    for (const [patch, code] of cases) {
      const res = await ctx.client().post('/api/auth/register', { ...form(patch), code: '123456' });
      assert.equal(res.status, 400, JSON.stringify(patch));
      assert.equal(res.body.error.code, code, JSON.stringify(patch));
    }
    const badCode = await ctx.client().post('/api/auth/register', { ...form({ username: 'fresh1' }), code: '12ab' });
    assert.equal(badCode.body.error.code, 'INVALID_CODE');
    const taken = await ctx.client().post('/api/auth/register', { ...form({ username: 'ALICE' }), code: '123456' });
    assert.equal(taken.status, 409);
    assert.equal(taken.body.error.code, 'USERNAME_TAKEN');
    assert.equal((await sendCode('bad-email')).status, 400);
  });

  test('隐藏的防机器人字段被填写时拒绝', async () => {
    const res = await ctx.client().post('/api/auth/register/code', { email: 'bot@example.com', website: 'http://spam' });
    assert.equal(res.status, 400);
    assert.equal(mailer.sent.filter((m) => m.to === 'bot@example.com').length, 0);
  });

  test('发信失败返回 502，且不占用冷却时间', async () => {
    mailer.fail = true;
    const res = await sendCode('down@example.com');
    assert.equal(res.status, 502);
    assert.equal(res.body.error.code, 'MAIL_FAILED');
    mailer.fail = false;
    assert.equal((await sendCode('down@example.com')).status, 200);
  });

  test('全站每日发送上限', async () => {
    ctx.config.emailCodeDailyCap = 1;
    try {
      assert.equal((await sendCode('cap1@example.com')).status, 200);
      const res = await sendCode('cap2@example.com');
      assert.equal(res.status, 503);
      assert.equal(res.body.error.code, 'DAILY_CAP_REACHED');
    } finally {
      ctx.config.emailCodeDailyCap = 200;
    }
  });

  test('管理员能看到用户的邮箱和注册方式', async () => {
    await addUser(ctx.db, { username: 'boss', password: 'boss-pass-1', role: 'admin' });
    const admin = await loginAs(ctx, 'boss', 'boss-pass-1');
    const res = await admin.get('/api/admin/users');
    const newbie = res.body.users.find((u) => u.username === 'newbie');
    assert.equal(newbie.email, 'newbie@example.com');
    assert.equal(newbie.registeredVia, 'self');
    assert.equal(res.body.users.find((u) => u.username === 'alice').registeredVia, 'admin');
  });
});

describe('注册关闭的情况', () => {
  test('未配置发信邮箱时注册关闭', async () => {
    const ctx = await startServer();
    try {
      const status = await ctx.client().get('/api/auth/registration');
      assert.equal(status.body.enabled, false);
      const res = await ctx.client().post('/api/auth/register/code', { email: 'x@example.com' });
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'REGISTRATION_CLOSED');
    } finally {
      await ctx.close();
    }
  });

  test('REGISTRATION_ENABLED=false 时即使配置了邮箱也关闭', async () => {
    const ctx = await startServer({ mailer: fakeMailer(), registrationEnabled: false });
    try {
      assert.equal((await ctx.client().get('/api/auth/registration')).body.enabled, false);
      const res = await ctx.client().post('/api/auth/register', { ...form(), code: '123456' });
      assert.equal(res.status, 403);
    } finally {
      await ctx.close();
    }
  });

  test('按 IP 限制注册频率', async () => {
    const ctx = await startServer({ mailer: fakeMailer(), registerRateLimit: 2 });
    try {
      for (let i = 0; i < 2; i += 1) await ctx.client().post('/api/auth/register', { ...form(), code: '123456' });
      const res = await ctx.client().post('/api/auth/register', { ...form(), code: '123456' });
      assert.equal(res.status, 429);
    } finally {
      await ctx.close();
    }
  });
});
