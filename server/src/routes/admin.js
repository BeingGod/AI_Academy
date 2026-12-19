import { Router } from 'express';
import { transaction } from '../db.js';
import { badRequest, HttpError, notFound } from '../http.js';
import { hashPassword } from '../auth/password.js';
import { publicUser } from '../auth/middleware.js';
import { deleteUserSessions } from '../auth/sessions.js';
import {
  validateDisplayName,
  validatePassword,
  validateRole,
  validateStatus,
  validateUsername,
} from '../auth/validation.js';
import { indexStatus } from '../content/repository.js';
import { levelStats } from '../game.js';
import { reindex } from '../content/indexer.js';
import { createUser, findUserById } from '../users.js';

function adminUser(row) {
  return { ...publicUser(row), lockedUntil: row.locked_until && row.locked_until > Date.now() ? row.locked_until : null };
}

export function adminRouter(db, config) {
  const router = Router();

  router.get('/users', (req, res) => {
    const users = db.prepare('SELECT * FROM users ORDER BY id').all().map(adminUser);
    res.json({ users });
  });

  router.post('/users', async (req, res) => {
    const body = req.body ?? {};
    const username = validateUsername(body.username);
    const displayName = validateDisplayName(body.displayName ?? body.username);
    const password = validatePassword(body.password);
    const role = validateRole(body.role ?? 'user');
    const passwordHash = await hashPassword(password);
    const user = createUser(db, { username, displayName, passwordHash, role });
    res.status(201).json({ user: adminUser(user) });
  });

  router.patch('/users/:id', async (req, res) => {
    const id = /^\d+$/.test(req.params.id) ? Number(req.params.id) : NaN;
    const user = Number.isSafeInteger(id) ? findUserById(db, id) : null;
    if (!user) throw notFound('用户不存在');

    const body = req.body ?? {};
    const updates = {};
    if (body.displayName !== undefined) updates.display_name = validateDisplayName(body.displayName);
    if (body.role !== undefined) updates.role = validateRole(body.role);
    if (body.status !== undefined) updates.status = validateStatus(body.status);
    if (body.password !== undefined) updates.password_hash = await hashPassword(validatePassword(body.password));
    if (Object.keys(updates).length === 0) throw badRequest('没有需要修改的字段');

    if (user.id === req.user.id && (updates.role === 'user' || updates.status === 'disabled')) {
      throw badRequest('不能取消自己的管理员身份或禁用自己', 'CANNOT_MODIFY_SELF');
    }
    if (updates.password_hash) {
      updates.failed_logins = 0;
      updates.locked_until = null;
    }

    transaction(db, () => {
      const columns = Object.keys(updates);
      db.prepare(`UPDATE users SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`).run(
        ...columns.map((column) => updates[column]),
        user.id,
      );
      if (updates.status === 'disabled' || updates.password_hash) deleteUserSessions(db, user.id);
    });
    res.json({ user: adminUser(findUserById(db, user.id)) });
  });

  router.get('/stats', (req, res) => {
    res.json(levelStats(db));
  });

  router.get('/index', (req, res) => {
    res.json({ index: indexStatus(db) });
  });

  router.post('/reindex', (req, res) => {
    try {
      const result = reindex(db, config.contentDir);
      res.json({ result, index: indexStatus(db) });
    } catch (error) {
      throw new HttpError(422, 'REINDEX_FAILED', `重建索引失败：${error.message}`);
    }
  });

  return router;
}
