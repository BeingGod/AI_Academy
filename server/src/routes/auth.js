import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { transaction } from '../db.js';
import { badRequest, forbidden, HttpError, sendError } from '../http.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../auth/password.js';
import { publicUser, requireUser } from '../auth/middleware.js';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  deleteUserSessions,
  setSessionCookie,
} from '../auth/sessions.js';
import { validatePassword } from '../auth/validation.js';
import { findUserById, findUserByUsername } from '../users.js';

const invalidCredentials = () => new HttpError(401, 'INVALID_CREDENTIALS', '用户名或密码不对，再检查一下');

export function authRouter(db, config) {
  const router = Router();
  const loginLimiter = rateLimit({
    windowMs: config.loginRateWindowMs,
    limit: config.loginRateLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => sendError(res, 429, 'TOO_MANY_REQUESTS', '登录试得太频繁了，请 15 分钟后再试'),
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      throw badRequest('请把用户名和密码都填上');
    }
    if (username.length > 64 || password.length > 128) throw invalidCredentials();

    const user = findUserByUsername(db, username);
    const now = Date.now();
    if (!user) {
      await burnPasswordCheck(password);
      throw invalidCredentials();
    }
    if (user.locked_until && user.locked_until > now) {
      const minutes = Math.ceil((user.locked_until - now) / 60000);
      throw new HttpError(429, 'ACCOUNT_LOCKED', `密码输错的次数太多了，请 ${minutes} 分钟后再试`);
    }
    if (!(await verifyPassword(password, user.password_hash))) {
      const failed = user.failed_logins + 1;
      const locked = failed >= config.maxFailedLogins;
      db.prepare('UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?').run(
        locked ? 0 : failed,
        locked ? now + config.lockoutMs : null,
        user.id,
      );
      throw invalidCredentials();
    }
    if (user.status !== 'active') throw forbidden('这个账号已被停用，请联系管理员', 'ACCOUNT_DISABLED');

    db.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = ? WHERE id = ?').run(
      now,
      user.id,
    );
    const session = createSession(db, user.id, config.sessionTtlDays);
    setSessionCookie(res, session.token, session.expiresAt, config);
    res.json({ user: publicUser({ ...user, last_login_at: now }) });
  });

  router.post('/logout', requireUser, (req, res) => {
    deleteSession(db, req.sessionToken);
    clearSessionCookie(res, config);
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    res.json({ user: req.user ? publicUser(req.user) : null });
  });

  router.post('/password', requireUser, async (req, res) => {
    const { oldPassword, newPassword } = req.body ?? {};
    if (typeof oldPassword !== 'string' || !oldPassword) throw badRequest('请输入当前密码');
    validatePassword(newPassword, '新密码');
    const user = findUserById(db, req.user.id);
    if (!(await verifyPassword(oldPassword, user.password_hash))) {
      throw badRequest('当前密码不对，再检查一下', 'WRONG_PASSWORD');
    }
    const passwordHash = await hashPassword(newPassword);
    const session = transaction(db, () => {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, user.id);
      deleteUserSessions(db, user.id);
      return createSession(db, user.id, config.sessionTtlDays);
    });
    setSessionCookie(res, session.token, session.expiresAt, config);
    res.json({ ok: true });
  });

  return router;
}
