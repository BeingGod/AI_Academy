import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { addUser, loginAs, startServer } from './helpers.js';

function answersFor(ctx, attempt, { correct = true } = {}) {
  const find = ctx.db.prepare('SELECT answer, options FROM questions WHERE course_slug = ? AND qid = ?');
  return attempt.questions.map((question) => {
    const row = find.get(question.course, question.id);
    const answer = JSON.parse(row.answer);
    if (correct) return answer;
    const count = JSON.parse(row.options).length;
    const wrong = [...Array(count).keys()].find((i) => !answer.includes(i));
    return [wrong];
  });
}

async function passQuiz(ctx, client, slug, kind = 'level') {
  const start = await client.post(`/api/courses/${slug}/quiz`, { kind });
  assert.equal(start.status, 201, JSON.stringify(start.body));
  const res = await client.post(`/api/quiz-attempts/${start.body.attempt.id}/submit`, { answers: answersFor(ctx, start.body.attempt) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.passed, true);
  return res.body;
}

describe('闯关：学习路线与章末练习', () => {
  let ctx;
  let client;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'erin', password: 'erin-pass-12' });
    client = await loginAs(ctx, 'erin', 'erin-pass-12');
  });
  after(() => ctx.close());

  test('GET /api/path 按阶段返回关卡，关卡连续编号', async () => {
    const res = await ctx.client().get('/api/path');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.stages.map((s) => s.name), ['前端', '后端']);
    const levels = res.body.stages.flatMap((s) => s.levels);
    assert.deepEqual(levels.map((l) => [l.slug, l.level, l.status]), [
      ['web', 1, 'open'],
      ['py', 2, 'open'],
      ['ai', 3, 'soon'],
    ]);
    assert.equal(levels[0].firstLesson, 'intro');
    assert.equal(levels[1].hasChallenge, true);
    assert.deepEqual(levels.map((l) => l.exerciseCount), [0, 1, 0]);
    assert.deepEqual(levels[2].outline, ['什么是大模型', '什么是 Agent']);
    assert.equal(levels[2].lessonCount, 0);
  });

  test('GET /api/courses/:course 返回关卡信息与闯关配置', async () => {
    const res = await ctx.client().get('/api/courses/py');
    assert.equal(res.status, 200);
    const { course } = res.body;
    assert.equal(course.badge, '蛇语者');
    assert.deepEqual(course.quiz, { size: 3, pass: 2, poolSize: 3 });
    assert.deepEqual(course.challenge, { title: '求和' });
    assert.equal(course.prevLevel.slug, 'web');
    assert.equal(course.nextLevel.status, 'soon');
  });

  test('章节附带章末练习，但不下发答案', async () => {
    const res = await ctx.client().get('/api/courses/web/lessons/intro');
    assert.equal(res.body.lesson.practice.length, 1);
    const [question] = res.body.lesson.practice;
    assert.equal(question.id, 'intro-1');
    assert.deepEqual(question.options, ['HTML', '<code>CSS</code>']);
    assert.equal(question.answer, undefined);
    assert.equal(question.solved, false);
  });

  test('章末练习判分：游客可做，登录后答对记经验一次', async () => {
    const anon = ctx.client();
    const wrong = await anon.post('/api/practice/check', { course: 'web', id: 'intro-1', answer: [1] });
    assert.equal(wrong.status, 200);
    assert.equal(wrong.body.correct, false);
    assert.deepEqual(wrong.body.answer, [0]);
    assert.match(wrong.body.explanationHtml, /HTML 负责结构/);

    const first = await client.post('/api/practice/check', { course: 'web', id: 'intro-1', answer: [0] });
    assert.equal(first.body.correct, true);
    assert.equal(first.body.xpGained, 5);
    const again = await client.post('/api/practice/check', { course: 'web', id: 'intro-1', answer: [0] });
    assert.equal(again.body.xpGained, 0);
    const lesson = await client.get('/api/courses/web/lessons/intro');
    assert.equal(lesson.body.lesson.practice[0].solved, true);
  });

  test('章末练习接口不能用来查闯关题答案', async () => {
    const res = await ctx.client().post('/api/practice/check', { course: 'web', id: 'w1', answer: [0] });
    assert.equal(res.status, 404);
    assert.equal((await ctx.client().post('/api/practice/check', { course: 'web', id: 'intro-1', answer: [] })).status, 400);
    assert.equal((await ctx.client().post('/api/practice/check', { course: 'web', id: 'intro-1', answer: [9] })).status, 400);
  });
});

describe('闯关：测验、编程挑战、跳级', () => {
  let ctx;
  before(async () => {
    ctx = await startServer();
    for (const name of ['bob', 'carol', 'dave', 'frank']) await addUser(ctx.db, { username: name, password: `${name}-pass-12` });
    await addUser(ctx.db, { username: 'root1', password: 'root1-pass-12', role: 'admin' });
  });
  after(() => ctx.close());

  test('未登录不能开始测验或提交挑战', async () => {
    const anon = ctx.client();
    assert.equal((await anon.post('/api/courses/web/quiz')).status, 401);
    assert.equal((await anon.post('/api/courses/py/challenge/pass', { code: 'x' })).status, 401);
    assert.equal((await anon.get('/api/me/game')).status, 401);
  });

  test('未解锁的关卡不能测验；即将开放的关卡返回 409', async () => {
    const bob = await loginAs(ctx, 'bob', 'bob-pass-12');
    const locked = await bob.post('/api/courses/py/quiz');
    assert.equal(locked.status, 403);
    assert.equal(locked.body.error.code, 'LEVEL_LOCKED');
    assert.equal((await bob.post('/api/courses/ai/quiz')).status, 409);
    assert.equal((await bob.post('/api/courses/nope/quiz')).status, 404);
    assert.equal((await bob.post('/api/courses/web/quiz', { kind: 'boss' })).status, 400);
  });

  test('测验题不含答案；未通过要冷却；不能重复交卷', async () => {
    const bob = await loginAs(ctx, 'bob', 'bob-pass-12');
    const start = await bob.post('/api/courses/web/quiz');
    assert.equal(start.status, 201);
    const { attempt } = start.body;
    assert.equal(attempt.questions.length, 3);
    assert.equal(attempt.pass, 2);
    assert.ok(attempt.questions.every((q) => q.answer === undefined && q.course === 'web'));
    assert.ok(attempt.questions.every((q) => q.id !== 'intro-1'), '章末练习题不进入闯关题库');

    assert.equal((await bob.post(`/api/quiz-attempts/${attempt.id}/submit`, { answers: [[0]] })).status, 400);
    const res = await bob.post(`/api/quiz-attempts/${attempt.id}/submit`, { answers: answersFor(ctx, attempt, { correct: false }) });
    assert.equal(res.status, 200);
    assert.equal(res.body.passed, false);
    assert.equal(res.body.score, 0);
    assert.ok(res.body.retryAt > Date.now());
    assert.ok(res.body.results.every((r) => Array.isArray(r.answer) && r.explanationHtml));

    assert.equal((await bob.post(`/api/quiz-attempts/${attempt.id}/submit`, { answers: answersFor(ctx, attempt) })).status, 409);
    const cooldown = await bob.post('/api/courses/web/quiz');
    assert.equal(cooldown.status, 429);
    assert.equal(cooldown.body.error.code, 'QUIZ_COOLDOWN');
    assert.ok(cooldown.body.error.retryAt > Date.now());

    const carol = await loginAs(ctx, 'carol', 'carol-pass-12');
    assert.equal((await carol.post(`/api/quiz-attempts/${attempt.id}/submit`, { answers: answersFor(ctx, attempt) })).status, 404);
  });

  test('超时的测验不能交卷', async () => {
    const frank = await loginAs(ctx, 'frank', 'frank-pass-12');
    const { body } = await frank.post('/api/courses/web/quiz');
    ctx.db.prepare('UPDATE quiz_attempts SET expires_at = ? WHERE id = ?').run(Date.now() - 1, body.attempt.id);
    const res = await frank.post(`/api/quiz-attempts/${body.attempt.id}/submit`, { answers: answersFor(ctx, body.attempt) });
    assert.equal(res.status, 410);
  });

  test('通关流程：测验 + 编程挑战，解锁下一关并获得徽章', async () => {
    const carol = await loginAs(ctx, 'carol', 'carol-pass-12');
    const web = await passQuiz(ctx, carol, 'web');
    assert.deepEqual(web.newBadges.map((b) => b.badge), ['网页学徒']);
    assert.equal(web.xpGained, 100);
    let state = (await carol.get('/api/me/game')).body;
    assert.deepEqual(state.levels.map((l) => [l.slug, l.unlocked, l.passed]), [
      ['web', true, true],
      ['py', true, false],
      ['ai', false, false],
    ]);
    assert.equal(state.title, '网页学徒');

    const py = await passQuiz(ctx, carol, 'py');
    assert.deepEqual(py.newBadges, [], '还差编程挑战');

    const challenge = await carol.get('/api/courses/py/challenge');
    assert.equal(challenge.status, 200);
    assert.equal(challenge.body.challenge.title, '求和');
    assert.equal(challenge.body.challenge.timeoutMs, 5000);
    assert.match(challenge.body.challenge.test, /assert add\(1, 2\) == 3/);
    assert.equal(challenge.body.challenge.solution, undefined);
    assert.doesNotMatch(JSON.stringify(challenge.body), /return a \+ b/);

    assert.equal((await carol.post('/api/courses/py/challenge/pass', { code: '  ' })).status, 400);
    assert.equal((await carol.post('/api/courses/py/challenge/pass', { code: 'x'.repeat(20_001) })).status, 400);
    const pass = await carol.post('/api/courses/py/challenge/pass', { code: 'def add(a, b):\n    return a + b\n' });
    assert.equal(pass.status, 200);
    assert.deepEqual(pass.body.newBadges.map((b) => b.badge), ['蛇语者']);

    state = (await carol.get('/api/me/game')).body;
    assert.equal(state.title, '蛇语者');
    assert.equal(state.rank.xp, 200);
    assert.equal(state.rank.lv, 2);
    assert.equal((await carol.get('/api/courses/py/challenge')).body.challenge.passed, true);
    assert.equal((await carol.get('/api/courses/web/challenge')).status, 404);
  });

  test('未解锁时不能提交编程挑战', async () => {
    const dave = await loginAs(ctx, 'dave', 'dave-pass-12');
    const res = await dave.post('/api/courses/py/challenge/pass', { code: 'print(1)' });
    assert.equal(res.status, 403);
  });

  test('跳级测验：通过后前面各关视为通关', async () => {
    const dave = await loginAs(ctx, 'dave', 'dave-pass-12');
    assert.equal((await dave.post('/api/courses/web/quiz', { kind: 'skip' })).body.error.code, 'SKIP_NOT_AVAILABLE');
    const result = await passQuiz(ctx, dave, 'py', 'skip');
    assert.equal(result.total, 3);
    assert.equal(result.pass, 3);
    const state = (await dave.get('/api/me/game')).body;
    const web = state.levels.find((l) => l.slug === 'web');
    const py = state.levels.find((l) => l.slug === 'py');
    assert.equal(web.passed, true);
    assert.equal(web.passedVia, 'skip');
    assert.equal(py.unlocked, true);
    assert.equal(py.passed, false);
    assert.equal((await dave.post('/api/courses/py/quiz', { kind: 'skip' })).body.error.code, 'ALREADY_UNLOCKED');
  });

  test('管理员可查看闯关统计，普通用户 403', async () => {
    const bob = await loginAs(ctx, 'bob', 'bob-pass-12');
    assert.equal((await bob.get('/api/admin/stats')).status, 403);
    const admin = await loginAs(ctx, 'root1', 'root1-pass-12');
    const res = await admin.get('/api/admin/stats');
    assert.equal(res.status, 200);
    const web = res.body.levels.find((l) => l.slug === 'web');
    assert.ok(web.attempts >= 2);
    assert.equal(web.quizPassedUsers, 1);
    assert.equal(res.body.levels.find((l) => l.slug === 'py').challengePassedUsers, 1);
    assert.ok(Array.isArray(res.body.hardestQuestions));
  });
});

describe('编程练习', () => {
  let ctx;
  let client;
  before(async () => {
    ctx = await startServer();
    await addUser(ctx.db, { username: 'fay', password: 'fay-pass-123' });
    client = await loginAs(ctx, 'fay', 'fay-pass-123');
  });
  after(() => ctx.close());

  test('章节附带编程练习，不下发参考答案；关卡信息含数量', async () => {
    const anon = ctx.client();
    const { exercises } = (await anon.get('/api/courses/py/lessons/hello')).body.lesson;
    assert.equal(exercises.length, 1);
    const [exercise] = exercises;
    assert.deepEqual(Object.keys(exercise).sort(), ['code', 'difficulty', 'html', 'id', 'passed', 'starter', 'test', 'timeoutMs', 'title']);
    assert.equal(exercise.id, 'hello-1');
    assert.equal(exercise.difficulty, 'medium');
    assert.equal(exercise.timeoutMs, 10_000);
    assert.equal(exercise.passed, false);
    assert.doesNotMatch(JSON.stringify(exercise), /return x \* 2/);
    assert.equal((await anon.get('/api/courses/py')).body.course.exerciseCount, 1);
    assert.deepEqual((await anon.get('/api/courses/web/lessons/intro')).body.lesson.exercises, []);
  });

  test('提交通过记录：首次加经验，再次提交只更新代码；下次打开带回自己的代码', async () => {
    const url = '/api/courses/py/exercises/hello-1/pass';
    const first = await client.post(url, { code: 'v1' });
    assert.equal(first.status, 200);
    assert.equal(first.body.xpGained, 10);
    assert.equal(first.body.state.levels.find((level) => level.slug === 'py').exercisesPassed, 1);
    const second = await client.post(url, { code: 'v2' });
    assert.equal(second.body.xpGained, 0);
    const [exercise] = (await client.get('/api/courses/py/lessons/hello')).body.lesson.exercises;
    assert.equal(exercise.passed, true);
    assert.equal(exercise.code, 'v2');
  });

  test('未登录、代码为空、练习不存在分别返回 401、400、404', async () => {
    const url = '/api/courses/py/exercises/hello-1/pass';
    assert.equal((await ctx.client().post(url, { code: 'x' })).status, 401);
    assert.equal((await client.post(url, { code: ' ' })).status, 400);
    assert.equal((await client.post('/api/courses/py/exercises/nope/pass', { code: 'x' })).status, 404);
  });
});
