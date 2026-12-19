import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { transaction } from '../db.js';
import { badRequest, forbidden, HttpError, sendError } from '../http.js';
import { hashPassword } from '../auth/password.js';
import { publicUser } from '../auth/middleware.js';
import { createSession, setSessionCookie } from '../auth/sessions.js';
import {
  validateDisplayName,
  validateEmail,
  validateEmailCode,
  validateNewPassword,
  validateNewUsername,
} from '../auth/validation.js';
import { alreadyRegisteredMail, registrationCodeMail } from '../mail.js';
import { createUser, findUserByEmail, findUserByUsername } from '../users.js';

const PURPOSE = 'register';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const hashCode = (email, code) => crypto.createHash('sha256').update(`${PURPOSE}:${email}:${code}`).digest('hex');
const invalidCode = () => badRequest('验证码不对或者已经过期了，请重新获取一个', 'CODE_INVALID');

function sameHash(a, b) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function pruneEmailCodes(db) {
  return db.prepare('DELETE FROM email_codes WHERE created_at <= ?').run(Date.now() - DAY_MS).changes;
}

export function registerRouter(db, config, mailer) {
  const router = Router();
  const available = () => config.registrationEnabled && mailer.configured;
  const limiter = (limit, message) =>
    rateLimit({
      windowMs: HOUR_MS,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: (req, res) => sendError(res, 429, 'TOO_MANY_REQUESTS', message),
    });

  function ensureOpen(req, res, next) {
    if (!available()) return next(forbidden('现在还不能自己注册，请联系管理员', 'REGISTRATION_CLOSED'));
    const honeypot = req.body?.website;
    if (honeypot !== undefined && honeypot !== '') return next(badRequest('请求无效'));
    return next();
  }

  router.get('/registration', (req, res) => {
    res.json({
      enabled: available(),
      emailCodeCooldown: config.emailCodeCooldownMs / 1000,
      emailCodeTtl: config.emailCodeTtlMs / 1000,
    });
  });

  router.post(
    '/register/code',
    ensureOpen,
    limiter(config.emailCodeRateLimit, '验证码发得太频繁了，请 1 小时后再试'),
    async (req, res) => {
      const email = validateEmail(req.body?.email);
      const now = Date.now();
      const latest = db
        .prepare('SELECT created_at FROM email_codes WHERE email = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1')
        .get(email, PURPOSE);
      if (latest && now - latest.created_at < config.emailCodeCooldownMs) {
        const wait = Math.ceil((config.emailCodeCooldownMs - (now - latest.created_at)) / 1000);
        res.set('Retry-After', String(wait));
        throw new HttpError(429, 'CODE_COOLDOWN', `发送太频繁，请 ${wait} 秒后再试`);
      }
      const hourly = db
        .prepare('SELECT COUNT(*) AS n FROM email_codes WHERE email = ? AND purpose = ? AND created_at > ?')
        .get(email, PURPOSE, now - HOUR_MS).n;
      if (hourly >= config.emailCodePerEmailHourly) {
        throw new HttpError(429, 'TOO_MANY_REQUESTS', '这个邮箱获取验证码的次数太多了，请 1 小时后再试');
      }
      const daily = db.prepare('SELECT COUNT(*) AS n FROM email_codes WHERE created_at > ?').get(now - DAY_MS).n;
      if (daily >= config.emailCodeDailyCap) {
        throw new HttpError(503, 'DAILY_CAP_REACHED', '今天能发的验证码已经发完了，明天再来吧');
      }

      const registered = Boolean(findUserByEmail(db, email));
      const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
      const storedHash = registered ? crypto.randomBytes(32).toString('hex') : hashCode(email, code);
      const id = transaction(db, () => {
        db.prepare(
          'UPDATE email_codes SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL',
        ).run(now, email, PURPOSE);
        return db
          .prepare(
            `INSERT INTO email_codes (email, purpose, code_hash, ip, created_at, expires_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(email, PURPOSE, storedHash, req.ip ?? null, now, now + config.emailCodeTtlMs).lastInsertRowid;
      });

      const message = registered
        ? alreadyRegisteredMail()
        : registrationCodeMail(code, Math.round(config.emailCodeTtlMs / 60000));
      try {
        await mailer.send({ to: email, ...message });
      } catch (error) {
        db.prepare('DELETE FROM email_codes WHERE id = ?').run(id);
        console.error(`验证码邮件发送失败：${error.message}`);
        throw new HttpError(502, 'MAIL_FAILED', '验证码没发出去，检查一下邮箱地址，或者稍后再试');
      }
      res.json({
        ok: true,
        message: '验证码已经发到你的邮箱了，没收到的话看看垃圾邮件',
        cooldown: config.emailCodeCooldownMs / 1000,
      });
    },
  );

  router.post(
    '/register',
    ensureOpen,
    limiter(config.registerRateLimit, '注册试得太频繁了，请 1 小时后再试'),
    async (req, res) => {
      const body = req.body ?? {};
      const username = validateNewUsername(body.username);
      const displayName = validateDisplayName(
        typeof body.displayName === 'string' && body.displayName.trim() ? body.displayName : username,
      );
      const email = validateEmail(body.email);
      const code = validateEmailCode(body.code);
      const password = validateNewPassword(body.password, username);
      if (findUserByUsername(db, username)) throw new HttpError(409, 'USERNAME_TAKEN', '这个用户名已经有人用了，换一个吧');

      const now = Date.now();
      const row = db
        .prepare(
          `SELECT id, code_hash, attempts FROM email_codes
           WHERE email = ? AND purpose = ? AND consumed_at IS NULL AND expires_at > ?
           ORDER BY created_at DESC LIMIT 1`,
        )
        .get(email, PURPOSE, now);
      if (!row || row.attempts >= config.emailCodeMaxAttempts) throw invalidCode();
      if (!sameHash(row.code_hash, hashCode(email, code))) {
        const attempts = row.attempts + 1;
        db.prepare('UPDATE email_codes SET attempts = ?, consumed_at = ? WHERE id = ?').run(
          attempts,
          attempts >= config.emailCodeMaxAttempts ? now : null,
          row.id,
        );
        const left = config.emailCodeMaxAttempts - attempts;
        throw left > 0 ? badRequest(`验证码不对，还可以再试 ${left} 次`, 'CODE_INVALID') : invalidCode();
      }

      const passwordHash = await hashPassword(password);
      const { user, session } = transaction(db, () => {
        const consumed = db
          .prepare('UPDATE email_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL')
          .run(Date.now(), row.id).changes;
        if (consumed !== 1) throw invalidCode();
        const created = createUser(db, {
          username,
          displayName,
          passwordHash,
          role: 'user',
          email,
          registeredVia: 'self',
        });
        const loginAt = Date.now();
        db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(loginAt, created.id);
        return {
          user: { ...created, last_login_at: loginAt },
          session: createSession(db, created.id, config.sessionTtlDays),
        };
      });
      setSessionCookie(res, session.token, session.expiresAt, config);
      res.status(201).json({ user: publicUser(user) });
    },
  );

  return router;
}
