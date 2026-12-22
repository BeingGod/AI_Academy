import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    failed_logins INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER,
    created_at INTEGER NOT NULL,
    last_login_at INTEGER
  );

  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user_id ON sessions(user_id);

  CREATE TABLE courses (
    slug TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    summary TEXT NOT NULL,
    runner TEXT NOT NULL,
    position INTEGER NOT NULL
  );

  CREATE TABLE lessons (
    id INTEGER PRIMARY KEY,
    course_slug TEXT NOT NULL REFERENCES courses(slug) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL,
    html TEXT NOT NULL,
    text TEXT NOT NULL,
    examples TEXT NOT NULL,
    source_path TEXT NOT NULL,
    source_hash TEXT NOT NULL,
    indexed_at INTEGER NOT NULL,
    UNIQUE (course_slug, slug)
  );

  CREATE VIRTUAL TABLE lessons_fts USING fts5(
    title, text, content='lessons', content_rowid='id', tokenize='trigram'
  );

  CREATE TABLE progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    lesson_slug TEXT NOT NULL,
    completed_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, course_slug, lesson_slug)
  );

  CREATE TABLE bookmarks (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    lesson_slug TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, course_slug, lesson_slug)
  );
  `,
  `
  ALTER TABLE users ADD COLUMN email TEXT COLLATE NOCASE;
  ALTER TABLE users ADD COLUMN registered_via TEXT NOT NULL DEFAULT 'admin';
  CREATE UNIQUE INDEX users_email ON users(email) WHERE email IS NOT NULL;

  CREATE TABLE email_codes (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    ip TEXT,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed_at INTEGER
  );
  CREATE INDEX email_codes_lookup ON email_codes(email, purpose, created_at);
  CREATE INDEX email_codes_created ON email_codes(created_at);
  `,
  `
  ALTER TABLE courses ADD COLUMN level INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE courses ADD COLUMN badge TEXT NOT NULL DEFAULT '';
  ALTER TABLE courses ADD COLUMN status TEXT NOT NULL DEFAULT 'open';
  ALTER TABLE courses ADD COLUMN outline TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE courses ADD COLUMN stage_summary TEXT NOT NULL DEFAULT '';
  ALTER TABLE courses ADD COLUMN quiz_size INTEGER NOT NULL DEFAULT 10;
  ALTER TABLE courses ADD COLUMN quiz_pass INTEGER NOT NULL DEFAULT 8;

  CREATE TABLE questions (
    id INTEGER PRIMARY KEY,
    course_slug TEXT NOT NULL REFERENCES courses(slug) ON DELETE CASCADE,
    qid TEXT NOT NULL,
    lesson_slug TEXT,
    position INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('single', 'multi')),
    question_html TEXT NOT NULL,
    options TEXT NOT NULL,
    answer TEXT NOT NULL,
    explanation_html TEXT NOT NULL,
    UNIQUE (course_slug, qid)
  );
  CREATE INDEX questions_lesson ON questions(course_slug, lesson_slug);

  CREATE TABLE challenges (
    course_slug TEXT PRIMARY KEY REFERENCES courses(slug) ON DELETE CASCADE,
    title TEXT NOT NULL,
    html TEXT NOT NULL,
    starter TEXT NOT NULL,
    test TEXT NOT NULL,
    solution TEXT NOT NULL,
    timeout_ms INTEGER NOT NULL
  );

  CREATE TABLE quiz_attempts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('level', 'skip')),
    questions TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    submitted_at INTEGER,
    answers TEXT,
    results TEXT,
    score INTEGER,
    total INTEGER,
    passed INTEGER
  );
  CREATE INDEX quiz_attempts_user ON quiz_attempts(user_id, course_slug, kind, started_at);

  CREATE TABLE practice_solved (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    qid TEXT NOT NULL,
    solved_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, course_slug, qid)
  );

  CREATE TABLE challenge_passes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    code TEXT NOT NULL,
    passed_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, course_slug)
  );
  `,
  `
  CREATE TABLE ai_requests (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('hint', 'ask')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ok', 'failed', 'aborted')),
    prompt_tokens INTEGER,
    completion_tokens INTEGER,
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  );
  CREATE INDEX ai_requests_user ON ai_requests(user_id, created_at);
  CREATE INDEX ai_requests_created ON ai_requests(created_at);
  `,
  `
  ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE revoked_tokens (
    jti TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );
  DROP TABLE sessions;
  `,
  `
  CREATE TABLE exercises (
    id INTEGER PRIMARY KEY,
    course_slug TEXT NOT NULL REFERENCES courses(slug) ON DELETE CASCADE,
    eid TEXT NOT NULL,
    lesson_slug TEXT NOT NULL,
    position INTEGER NOT NULL,
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    title TEXT NOT NULL,
    html TEXT NOT NULL,
    starter TEXT NOT NULL,
    test TEXT NOT NULL,
    solution TEXT NOT NULL,
    timeout_ms INTEGER NOT NULL,
    UNIQUE (course_slug, eid)
  );
  CREATE INDEX exercises_lesson ON exercises(course_slug, lesson_slug);

  CREATE TABLE exercise_passes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_slug TEXT NOT NULL,
    eid TEXT NOT NULL,
    code TEXT NOT NULL,
    passed_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, course_slug, eid)
  );
  `,
];

export function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  migrate(db);
  return db;
}

export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function getMeta(db, key) {
  return db.prepare('SELECT value FROM meta WHERE key = ?').get(key)?.value ?? null;
}

export function setMeta(db, key, value) {
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, String(value));
}

function migrate(db) {
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  let version = Number(getMeta(db, 'schema_version') ?? 0);
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    version += 1;
    transaction(db, () => {
      db.exec(sql);
      setMeta(db, 'schema_version', version);
    });
  }
}
