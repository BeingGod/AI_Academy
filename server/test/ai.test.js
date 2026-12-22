import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { LlmError } from '../src/ai/llm.js';
import { retrieve, tokenize } from '../src/ai/retriever.js';
import { addUser, loginAs, startServer } from './helpers.js';

function fakeLlm() {
  const llm = {
    configured: true,
    calls: [],
    fail: null,
    async *stream(messages) {
      llm.calls.push(messages);
      if (llm.fail) throw llm.fail;
      yield { type: 'thinking' };
      yield { type: 'thinking' };
      yield { type: 'delta', text: '先看看' };
      yield { type: 'delta', text: '报错信息。' };
      yield { type: 'usage', usage: { prompt_tokens: 12, completion_tokens: 6 } };
    },
  };
  return llm;
}

async function streamPost(ctx, client, url, body) {
  const res = await fetch(ctx.base + url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: client.cookie ?? '' },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  if (!res.headers.get('content-type')?.includes('ndjson')) return { status: res.status, body: JSON.parse(raw) };
  return { status: res.status, headers: res.headers, events: raw.trim().split('\n').map((line) => JSON.parse(line)) };
}

describe('AI 检索', () => {
  test('jieba 分词：转小写、保留词频、去掉问句词和标点', () => {
    assert.deepEqual(tokenize('什么是过拟合，怎么避免？'), ['拟合', '避免']);
    assert.deepEqual(tokenize('用 Matplotlib 画散点图'), ['matplotlib', '画', '散点图']);
    assert.deepEqual(tokenize('列表 列表'), ['列表', '列表']);
  });
});

describe('AI 助教接口', () => {
  let ctx;
  let llm;
  let user;
  before(async () => {
    llm = fakeLlm();
    ctx = await startServer({ llm, ai: { ...(await import('../src/config.js')).loadConfig({}).ai, userDailyLimit: 3, perMinuteLimit: 100 } });
    await addUser(ctx.db, { username: 'alice', password: 'alice-pass-1' });
    await addUser(ctx.db, { username: 'boss', password: 'boss-pass-12', role: 'admin' });
    user = await loginAs(ctx, 'alice', 'alice-pass-1');
  });
  after(() => ctx.close());

  test('未登录：状态可查，提问需要登录', async () => {
    const anon = ctx.client();
    const status = await anon.get('/api/ai/status');
    assert.equal(status.status, 200);
    assert.deepEqual(status.body, { enabled: true, loggedIn: false, quota: null });
    const res = await anon.post('/api/ai/hint', { kind: 'challenge', course: 'py', code: 'x' });
    assert.equal(res.status, 401);
  });

  test('编程挑战提示：以 NDJSON 事件返回，提示词含题目和学生代码，不含标准答案', async () => {
    const res = await streamPost(ctx, user, '/api/ai/hint', {
      kind: 'challenge',
      course: 'py',
      code: 'def add(a, b):\n    return a - b',
      output: 'AssertionError: add(1, 2) 应该等于 3',
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-accel-buffering'), 'no');
    assert.deepEqual(res.events.map((e) => e.type), ['start', 'thinking', 'delta', 'delta', 'done']);
    assert.equal(res.events[0].remaining, 2);
    assert.equal(res.events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), '先看看报错信息。');
    const prompt = llm.calls.at(-1).map((m) => m.content).join('\n');
    assert.match(prompt, /写一个函数 `add\(a, b\)`/);
    assert.match(prompt, /return a - b/);
    assert.match(prompt, /AssertionError/);
    assert.match(prompt, /绝不能给出完整的答案代码/);
    assert.doesNotMatch(prompt, /return a \+ b/);
    const row = ctx.db.prepare('SELECT kind, status, prompt_tokens, completion_tokens FROM ai_requests ORDER BY id DESC LIMIT 1').get();
    assert.deepEqual({ ...row }, { kind: 'hint', status: 'ok', prompt_tokens: 12, completion_tokens: 6 });
  });

  test('编程练习提示：带上题目，不含参考答案；不存在的练习返回 404', async () => {
    const admin = await loginAs(ctx, 'boss', 'boss-pass-12');
    const res = await streamPost(ctx, admin, '/api/ai/hint', { kind: 'exercise', course: 'py', exercise: 'hello-1', code: 'def double(x):\n    return x' });
    assert.equal(res.status, 200);
    const prompt = llm.calls.at(-1).map((m) => m.content).join('\n');
    assert.match(prompt, /【编程练习】翻倍/);
    assert.match(prompt, /绝不能给出完整的答案代码/);
    assert.doesNotMatch(prompt, /return x \* 2/);
    assert.equal((await admin.post('/api/ai/hint', { kind: 'exercise', course: 'py', exercise: 'nope' })).status, 404);
  });

  test('实例提示：带上教程原始代码；不存在的实例返回 404', async () => {
    const res = await streamPost(ctx, user, '/api/ai/hint', { kind: 'example', course: 'py', lesson: 'hello', n: 1, code: 'print(hi)', output: "NameError: name 'hi' is not defined" });
    assert.equal(res.status, 200);
    assert.match(llm.calls.at(-1)[1].content, /print\("hello"\)/);
    const missing = await streamPost(ctx, user, '/api/ai/hint', { kind: 'example', course: 'py', lesson: 'hello', n: 9, code: '' });
    assert.equal(missing.status, 404);
  });

  test('课程问答：检索课程资料并返回出处', async () => {
    llm.calls.length = 0;
    const res = await streamPost(ctx, user, '/api/ai/ask', { question: '表格怎么做？', history: [{ role: 'user', content: '你好' }, { role: 'assistant', content: '你好！' }] });
    assert.equal(res.status, 200);
    const start = res.events[0];
    assert.equal(start.type, 'start');
    assert.equal(start.sources[0].lesson.slug, 'table');
    assert.equal(start.sources[0].n, 1);
    const messages = llm.calls[0];
    assert.equal(messages.length, 4);
    assert.match(messages.at(-1).content, /\[1\] 第 1 关「Web 教程」›《表格与布局》/);
    assert.match(messages.at(-1).content, /【学生的问题】表格怎么做？/);
  });

  test('每日次数用完返回 429，管理员不受个人限额', async () => {
    const res = await streamPost(ctx, user, '/api/ai/ask', { question: '列表是什么' });
    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'AI_QUOTA_EXCEEDED');
    const status = await user.get('/api/ai/status');
    assert.deepEqual(status.body.quota, { used: 3, limit: 3, remaining: 0 });
    const admin = await loginAs(ctx, 'boss', 'boss-pass-12');
    const ok = await streamPost(ctx, admin, '/api/ai/ask', { question: '列表是什么' });
    assert.equal(ok.status, 200);
    assert.equal(ok.events[0].remaining, null);
  });

  test('上游出错：返回错误事件，且不计入次数', async () => {
    const admin = await loginAs(ctx, 'boss', 'boss-pass-12');
    llm.fail = new LlmError(402, 'AI 服务余额不足，请联系管理员');
    const res = await streamPost(ctx, admin, '/api/ai/ask', { question: '列表是什么' });
    llm.fail = null;
    assert.deepEqual(res.events.at(-1), { type: 'error', message: 'AI 服务余额不足，请联系管理员' });
    const row = ctx.db.prepare('SELECT status FROM ai_requests ORDER BY id DESC LIMIT 1').get();
    assert.equal(row.status, 'failed');
  });

  test('参数校验', async () => {
    const admin = await loginAs(ctx, 'boss', 'boss-pass-12');
    assert.equal((await admin.post('/api/ai/ask', { question: '' })).status, 400);
    assert.equal((await admin.post('/api/ai/ask', { question: 'x'.repeat(501) })).status, 400);
    assert.equal((await admin.post('/api/ai/ask', { question: 'hi', history: 'x' })).status, 400);
    assert.equal((await admin.post('/api/ai/hint', { kind: 'quiz', course: 'py' })).status, 400);
    assert.equal((await admin.post('/api/ai/hint', { kind: 'challenge', course: '../x' })).status, 400);
    assert.equal((await admin.post('/api/ai/hint', { kind: 'challenge', course: 'web' })).status, 404);
  });

  test('检索：限定章节时优先返回当前章节', async () => {
    const hits = await retrieve(ctx.db, '列表', { course: 'py', lesson: 'hello' });
    assert.equal(hits[0].lesson.slug, 'hello');
  });

  test('检索：不收录「扩展阅读」小节', async () => {
    const hits = await retrieve(ctx.db, '延伸资料专用词甲乙丙');
    assert.ok(hits.every((hit) => hit.heading !== '扩展阅读'));
  });
});

describe('AI 未配置', () => {
  let ctx;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'bob', password: 'bob-pass-12' });
  });
  after(() => ctx.close());

  test('状态为未开放，提问返回 503', async () => {
    const client = await loginAs(ctx, 'bob', 'bob-pass-12');
    const status = await client.get('/api/ai/status');
    assert.equal(status.body.enabled, false);
    const res = await client.post('/api/ai/ask', { question: '列表是什么' });
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'AI_UNAVAILABLE');
  });
});
