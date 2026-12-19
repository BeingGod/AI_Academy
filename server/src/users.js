import { conflict } from './http.js';

export function findUserByUsername(db, username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username) ?? null;
}

export function findUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
}

export function findUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email) ?? null;
}

export function createUser(
  db,
  { username, displayName, passwordHash, role = 'user', email = null, registeredVia = 'admin' },
) {
  if (findUserByUsername(db, username)) throw conflict(`用户名 ${username} 已存在`);
  if (email && findUserByEmail(db, email)) throw conflict('这个邮箱已经注册过了');
  const result = db
    .prepare(
      `INSERT INTO users (username, display_name, password_hash, role, status, created_at, email, registered_via)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    )
    .run(username, displayName, passwordHash, role, Date.now(), email, registeredVia);
  return findUserById(db, Number(result.lastInsertRowid));
}
