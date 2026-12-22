import crypto from 'node:crypto';
import { transaction } from './db.js';
import { badRequest, conflict, forbidden, HttpError, notFound } from './http.js';

export const XP = { lesson: 10, practice: 5, exercise: 10, level: 100 };
export const RANKS = [
  { lv: 1, xp: 0 },
  { lv: 2, xp: 100 },
  { lv: 3, xp: 250 },
  { lv: 4, xp: 450 },
  { lv: 5, xp: 700 },
  { lv: 6, xp: 1000 },
  { lv: 7, xp: 1400 },
  { lv: 8, xp: 1900 },
  { lv: 9, xp: 2500 },
  { lv: 10, xp: 3200 },
];
const MAX_CODE_LENGTH = 20_000;

export function levelRows(db) {
  return db
    .prepare(
      `SELECT c.slug, c.title, c.level, c.badge, c.status, c.quiz_size, c.quiz_pass,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_slug = c.slug) AS lesson_count,
              (SELECT COUNT(*) FROM questions q WHERE q.course_slug = c.slug AND q.lesson_slug IS NULL) AS pool_size,
              EXISTS (SELECT 1 FROM challenges ch WHERE ch.course_slug = c.slug) AS has_challenge
       FROM courses c ORDER BY c.level`,
    )
    .all();
}

function findLevel(db, slug) {
  const level = levelRows(db).find((row) => row.slug === slug);
  if (!level) throw notFound('关卡不存在');
  if (level.status !== 'open') throw new HttpError(409, 'LEVEL_NOT_OPEN', '该关卡即将开放，敬请期待');
  return level;
}

export function rankFor(xp) {
  let index = 0;
  while (index + 1 < RANKS.length && xp >= RANKS[index + 1].xp) index += 1;
  const next = RANKS[index + 1] ?? null;
  return { lv: RANKS[index].lv, xp, floor: RANKS[index].xp, next: next ? next.xp : null };
}

export function userGameState(db, userId, config) {
  const levels = levelRows(db);
  const quizRows = db
    .prepare(
      `SELECT course_slug, kind, MAX(passed) AS passed, MAX(score) AS best,
              MIN(CASE WHEN passed = 1 THEN submitted_at END) AS passed_at,
              MAX(CASE WHEN passed = 0 THEN submitted_at END) AS last_fail
       FROM quiz_attempts WHERE user_id = ? AND submitted_at IS NOT NULL GROUP BY course_slug, kind`,
    )
    .all(userId);
  const quiz = new Map(quizRows.map((row) => [`${row.kind}:${row.course_slug}`, row]));
  const challenges = new Map(
    db.prepare('SELECT course_slug, passed_at FROM challenge_passes WHERE user_id = ?').all(userId).map((row) => [row.course_slug, row.passed_at]),
  );
  const lessonsDone = new Map(
    db
      .prepare(
        `SELECT p.course_slug, COUNT(*) AS n FROM progress p
         JOIN lessons l ON l.course_slug = p.course_slug AND l.slug = p.lesson_slug
         WHERE p.user_id = ? GROUP BY p.course_slug`,
      )
      .all(userId)
      .map((row) => [row.course_slug, row.n]),
  );
  const practiceDone = new Map(
    db
      .prepare(
        `SELECT s.course_slug, COUNT(*) AS n FROM practice_solved s
         JOIN questions q ON q.course_slug = s.course_slug AND q.qid = s.qid
         WHERE s.user_id = ? GROUP BY s.course_slug`,
      )
      .all(userId)
      .map((row) => [row.course_slug, row.n]),
  );
  const exercisesDone = new Map(
    db
      .prepare(
        `SELECT p.course_slug, COUNT(*) AS n FROM exercise_passes p
         JOIN exercises e ON e.course_slug = p.course_slug AND e.eid = p.eid
         WHERE p.user_id = ? GROUP BY p.course_slug`,
      )
      .all(userId)
      .map((row) => [row.course_slug, row.n]),
  );

  let skipUpTo = 0;
  let skipAt = null;
  for (const level of levels) {
    const skip = quiz.get(`skip:${level.slug}`);
    if (skip?.passed && level.level > skipUpTo) {
      skipUpTo = level.level;
      skipAt = skip.passed_at;
    }
  }

  const now = Date.now();
  let previousPassed = true;
  const result = levels.map((level) => {
    const levelQuiz = quiz.get(`level:${level.slug}`);
    const skipQuiz = quiz.get(`skip:${level.slug}`);
    const quizPassed = Boolean(levelQuiz?.passed);
    const challengePassedAt = challenges.get(level.slug) ?? null;
    const skipped = level.level < skipUpTo;
    const earned = quizPassed && (!level.has_challenge || challengePassedAt !== null);
    const passed = level.status === 'open' && (earned || skipped);
    const unlocked = level.status === 'open' && (previousPassed || skipUpTo >= level.level);
    previousPassed = passed;
    const cooldown = (row) => (row?.last_fail && row.last_fail + config.quizCooldownMs > now ? row.last_fail + config.quizCooldownMs : null);
    return {
      slug: level.slug,
      level: level.level,
      status: level.status,
      unlocked,
      passed,
      passedVia: earned ? 'challenge' : skipped ? 'skip' : null,
      passedAt: earned ? Math.max(levelQuiz.passed_at, challengePassedAt ?? 0) : skipped ? skipAt : null,
      quizPassed,
      quizBest: levelQuiz?.best ?? null,
      quizCooldownUntil: cooldown(levelQuiz),
      skipCooldownUntil: cooldown(skipQuiz),
      hasChallenge: Boolean(level.has_challenge),
      challengePassed: challengePassedAt !== null,
      lessonsDone: lessonsDone.get(level.slug) ?? 0,
      lessonCount: level.lesson_count,
      practiceSolved: practiceDone.get(level.slug) ?? 0,
      exercisesPassed: exercisesDone.get(level.slug) ?? 0,
    };
  });

  const xp = result.reduce(
    (sum, item) =>
      sum + item.lessonsDone * XP.lesson + item.practiceSolved * XP.practice + item.exercisesPassed * XP.exercise + (item.passed ? XP.level : 0),
    0,
  );
  const badges = result
    .filter((item) => item.passed)
    .map((item) => ({ slug: item.slug, badge: levels.find((level) => level.slug === item.slug).badge, passedAt: item.passedAt }));
  const title = badges.length ? badges[badges.length - 1].badge : '编程新人';
  return { rank: rankFor(xp), title, badges, levels: result };
}

function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function publicQuestion(row) {
  return {
    course: row.course_slug,
    id: row.qid,
    type: row.type,
    questionHtml: row.question_html,
    options: JSON.parse(row.options),
  };
}

export function startQuiz(db, user, slug, kind, config) {
  if (kind !== 'level' && kind !== 'skip') throw badRequest('kind 只能是 level 或 skip');
  const level = findLevel(db, slug);
  const state = userGameState(db, user.id, config).levels.find((item) => item.slug === slug);
  let pool;
  let size;
  let pass;
  if (kind === 'level') {
    if (!state.unlocked) throw forbidden('请先通过上一关再来挑战本关', 'LEVEL_LOCKED');
    pool = db.prepare('SELECT * FROM questions WHERE course_slug = ? AND lesson_slug IS NULL').all(slug);
    size = level.quiz_size;
    pass = level.quiz_pass;
  } else {
    if (level.level === 1) throw badRequest('第 1 关无需跳级', 'SKIP_NOT_AVAILABLE');
    if (state.unlocked) throw badRequest('本关已解锁，无需跳级测验', 'ALREADY_UNLOCKED');
    pool = db
      .prepare(
        `SELECT q.* FROM questions q JOIN courses c ON c.slug = q.course_slug
         WHERE q.lesson_slug IS NULL AND c.status = 'open' AND c.level < ?`,
      )
      .all(level.level);
    size = Math.min(config.skipQuizSize, pool.length);
    pass = Math.min(size, Math.ceil(size * config.skipPassRatio));
  }
  const until = kind === 'level' ? state.quizCooldownUntil : state.skipCooldownUntil;
  if (until) {
    const minutes = Math.ceil((until - Date.now()) / 60000);
    throw new HttpError(429, 'QUIZ_COOLDOWN', `上次未通过，请 ${minutes} 分钟后再试，先回去复习一下吧`, { retryAt: until });
  }
  if (pool.length === 0) throw new HttpError(409, 'EMPTY_POOL', '题库为空，暂时无法测验');

  const picked = shuffle(pool).slice(0, size);
  const now = Date.now();
  const expiresAt = now + config.quizTtlMs;
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO quiz_attempts (user_id, course_slug, kind, questions, started_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(user.id, slug, kind, JSON.stringify(picked.map((row) => [row.course_slug, row.qid])), now, expiresAt);
  return {
    id: Number(lastInsertRowid),
    kind,
    level: { slug, title: level.title, level: level.level },
    pass,
    expiresAt,
    questions: picked.map(publicQuestion),
  };
}

function parseAnswer(value, optionCount) {
  if (!Array.isArray(value)) return null;
  const answer = [...new Set(value)].sort((a, b) => a - b);
  if (answer.some((n) => !Number.isInteger(n) || n < 0 || n >= optionCount)) return null;
  return answer;
}

const sameAnswer = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

export function submitQuiz(db, user, attemptId, body, config) {
  const attempt = db.prepare('SELECT * FROM quiz_attempts WHERE id = ? AND user_id = ?').get(attemptId, user.id);
  if (!attempt) throw notFound('测验不存在');
  if (attempt.submitted_at) throw conflict('这次测验已经交卷');
  if (attempt.expires_at < Date.now()) throw new HttpError(410, 'QUIZ_EXPIRED', '测验已超时，请重新开始');
  const answers = body?.answers;
  const keys = JSON.parse(attempt.questions);
  if (!Array.isArray(answers) || answers.length !== keys.length) throw badRequest(`answers 必须是长度为 ${keys.length} 的数组`);

  const find = db.prepare('SELECT * FROM questions WHERE course_slug = ? AND qid = ?');
  const results = keys.map(([course, qid], i) => {
    const row = find.get(course, qid);
    if (!row) return { course, id: qid, removed: true, correct: true, yourAnswer: [], answer: [] };
    const options = JSON.parse(row.options);
    const yours = parseAnswer(answers[i], options.length);
    if (yours === null) throw badRequest(`第 ${i + 1} 题的答案格式不正确`);
    const answer = JSON.parse(row.answer);
    return {
      course,
      id: qid,
      correct: sameAnswer(yours, answer),
      yourAnswer: yours,
      answer,
      explanationHtml: row.explanation_html,
    };
  });

  const level = levelRows(db).find((row) => row.slug === attempt.course_slug);
  const total = results.length;
  const score = results.filter((item) => item.correct).length;
  const pass = attempt.kind === 'level' ? level.quiz_pass : Math.min(total, Math.ceil(total * config.skipPassRatio));
  const passed = score >= Math.min(pass, total);
  const before = userGameState(db, user.id, config);
  const now = Date.now();
  const updated = db
    .prepare(
      `UPDATE quiz_attempts SET submitted_at = ?, answers = ?, results = ?, score = ?, total = ?, passed = ?
       WHERE id = ? AND submitted_at IS NULL`,
    )
    .run(now, JSON.stringify(answers), JSON.stringify(results.map(({ course, id, correct }) => ({ course, id, correct }))), score, total, passed ? 1 : 0, attempt.id);
  if (updated.changes !== 1) throw conflict('这次测验已经交卷');
  const after = userGameState(db, user.id, config);
  return {
    id: attempt.id,
    kind: attempt.kind,
    score,
    total,
    pass,
    passed,
    retryAt: passed ? null : now + config.quizCooldownMs,
    results,
    ...newlyEarned(before, after),
    state: after,
  };
}

function newlyEarned(before, after) {
  const was = new Set(before.badges.map((badge) => badge.slug));
  return {
    newBadges: after.badges.filter((badge) => !was.has(badge.slug)),
    xpGained: after.rank.xp - before.rank.xp,
  };
}

export function getChallenge(db, slug, userId) {
  const level = findLevel(db, slug);
  const row = db.prepare('SELECT * FROM challenges WHERE course_slug = ?').get(slug);
  if (!row) throw notFound('本关没有编程挑战');
  const mine = userId
    ? db.prepare('SELECT code, passed_at FROM challenge_passes WHERE user_id = ? AND course_slug = ?').get(userId, slug)
    : null;
  return {
    level: { slug, title: level.title, level: level.level },
    title: row.title,
    html: row.html,
    starter: row.starter,
    test: row.test,
    timeoutMs: row.timeout_ms,
    passed: Boolean(mine),
    passedAt: mine?.passed_at ?? null,
    code: mine?.code ?? null,
  };
}

function submittedCode(body) {
  const code = body?.code;
  if (typeof code !== 'string' || !code.trim()) throw badRequest('请提交通过测试的代码');
  if (code.length > MAX_CODE_LENGTH) throw badRequest(`代码不能超过 ${MAX_CODE_LENGTH} 个字符`);
  return code;
}

export function passChallenge(db, user, slug, body, config) {
  findLevel(db, slug);
  if (!db.prepare('SELECT 1 FROM challenges WHERE course_slug = ?').get(slug)) throw notFound('本关没有编程挑战');
  const code = submittedCode(body);
  const before = userGameState(db, user.id, config);
  if (!before.levels.find((item) => item.slug === slug).unlocked) throw forbidden('请先通过上一关再来挑战本关', 'LEVEL_LOCKED');
  const now = Date.now();
  transaction(db, () => {
    db.prepare(
      `INSERT INTO challenge_passes (user_id, course_slug, code, passed_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, course_slug) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at`,
    ).run(user.id, slug, code, now, now);
  });
  const after = userGameState(db, user.id, config);
  return { passed: true, ...newlyEarned(before, after), state: after };
}

export function practiceForLesson(db, course, lesson, userId) {
  const rows = db
    .prepare('SELECT * FROM questions WHERE course_slug = ? AND lesson_slug = ? ORDER BY position')
    .all(course, lesson);
  const solved = userId
    ? new Set(db.prepare('SELECT qid FROM practice_solved WHERE user_id = ? AND course_slug = ?').all(userId, course).map((row) => row.qid))
    : new Set();
  return rows.map((row) => ({ ...publicQuestion(row), solved: solved.has(row.qid) }));
}

export function checkPractice(db, user, body) {
  const { course, id } = body ?? {};
  if (typeof course !== 'string' || typeof id !== 'string') throw badRequest('缺少题目信息');
  const row = db.prepare('SELECT * FROM questions WHERE course_slug = ? AND qid = ? AND lesson_slug IS NOT NULL').get(course, id);
  if (!row) throw notFound('题目不存在');
  const yours = parseAnswer(body.answer, JSON.parse(row.options).length);
  if (!yours || yours.length === 0) throw badRequest('请选择答案');
  const answer = JSON.parse(row.answer);
  const correct = sameAnswer(yours, answer);
  let xpGained = 0;
  if (correct && user) {
    const { changes } = db
      .prepare('INSERT OR IGNORE INTO practice_solved (user_id, course_slug, qid, solved_at) VALUES (?, ?, ?, ?)')
      .run(user.id, course, id, Date.now());
    xpGained = changes ? XP.practice : 0;
  }
  return { correct, answer, explanationHtml: row.explanation_html, xpGained };
}

export function exercisesForLesson(db, course, lesson, userId) {
  const rows = db.prepare('SELECT * FROM exercises WHERE course_slug = ? AND lesson_slug = ? ORDER BY position').all(course, lesson);
  const passes = userId
    ? new Map(db.prepare('SELECT eid, code FROM exercise_passes WHERE user_id = ? AND course_slug = ?').all(userId, course).map((row) => [row.eid, row.code]))
    : new Map();
  return rows.map((row) => ({
    id: row.eid,
    title: row.title,
    difficulty: row.difficulty,
    html: row.html,
    starter: row.starter,
    test: row.test,
    timeoutMs: row.timeout_ms,
    passed: passes.has(row.eid),
    code: passes.get(row.eid) ?? null,
  }));
}

export function passExercise(db, user, slug, eid, body, config) {
  if (!db.prepare('SELECT 1 FROM exercises WHERE course_slug = ? AND eid = ?').get(slug, eid)) throw notFound('编程练习不存在');
  const code = submittedCode(body);
  const before = userGameState(db, user.id, config);
  const now = Date.now();
  db.prepare(
    `INSERT INTO exercise_passes (user_id, course_slug, eid, code, passed_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, course_slug, eid) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at`,
  ).run(user.id, slug, eid, code, now, now);
  const after = userGameState(db, user.id, config);
  return { passed: true, xpGained: after.rank.xp - before.rank.xp, state: after };
}

export function levelStats(db) {
  const levels = levelRows(db).filter((level) => level.status === 'open');
  const attempts = db.prepare('SELECT course_slug, kind, user_id, passed, results FROM quiz_attempts WHERE submitted_at IS NOT NULL').all();
  const challengeUsers = db.prepare('SELECT course_slug, COUNT(*) AS n FROM challenge_passes GROUP BY course_slug').all();
  const accuracy = new Map();
  for (const attempt of attempts) {
    for (const item of JSON.parse(attempt.results)) {
      const key = `${item.course}/${item.id}`;
      const entry = accuracy.get(key) ?? { course: item.course, id: item.id, answered: 0, correct: 0 };
      entry.answered += 1;
      entry.correct += item.correct ? 1 : 0;
      accuracy.set(key, entry);
    }
  }
  const questionText = db.prepare('SELECT question_html FROM questions WHERE course_slug = ? AND qid = ?');
  const hardest = [...accuracy.values()]
    .filter((item) => item.answered >= 3)
    .map((item) => ({ ...item, rate: item.correct / item.answered, questionHtml: questionText.get(item.course, item.id)?.question_html ?? null }))
    .filter((item) => item.questionHtml)
    .sort((a, b) => a.rate - b.rate || b.answered - a.answered)
    .slice(0, 20);
  return {
    levels: levels.map((level) => {
      const mine = attempts.filter((attempt) => attempt.course_slug === level.slug && attempt.kind === 'level');
      return {
        slug: level.slug,
        title: level.title,
        level: level.level,
        attempts: mine.length,
        passedAttempts: mine.filter((attempt) => attempt.passed).length,
        quizPassedUsers: new Set(mine.filter((attempt) => attempt.passed).map((attempt) => attempt.user_id)).size,
        challengePassedUsers: challengeUsers.find((row) => row.course_slug === level.slug)?.n ?? 0,
        skipAttempts: attempts.filter((attempt) => attempt.course_slug === level.slug && attempt.kind === 'skip').length,
      };
    }),
    hardestQuestions: hardest,
  };
}
