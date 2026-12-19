import crypto from 'node:crypto';
import { getMeta, setMeta } from '../db.js';

export const TOKEN_COOKIE = 'token';
const LEGACY_COOKIE = 'sid';
const DAY_SECONDS = 24 * 60 * 60;
const MAX_TOKEN_LENGTH = 2048;
const HEADER = encode({ alg: 'HS256', typ: 'JWT' });

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(part) {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

function hmac(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

export function resolveJwtSecret(db, configured) {
  if (configured) {
    if (Buffer.byteLength(configured) < 32) throw new Error('JWT_SECRET 至少需要 32 个字符');
    return configured;
  }
  let secret = getMeta(db, 'jwt_secret');
  if (!secret) {
    secret = crypto.randomBytes(48).toString('base64url');
    setMeta(db, 'jwt_secret', secret);
  }
  return secret;
}

export function signToken(user, config) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + config.tokenTtlDays * DAY_SECONDS;
  const claims = {
    sub: String(user.id),
    tv: user.token_version ?? 0,
    jti: crypto.randomBytes(16).toString('base64url'),
    iat: now,
    exp,
  };
  const unsigned = `${HEADER}.${encode(claims)}`;
  return { token: `${unsigned}.${hmac(unsigned, config.jwtSecret)}`, expiresAt: exp * 1000 };
}

export function verifyToken(token, secret) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = Buffer.from(hmac(`${header}.${payload}`, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const { alg, typ } = decode(header);
    if (alg !== 'HS256' || typ !== 'JWT') return null;
    const claims = decode(payload);
    const valid =
      typeof claims.sub === 'string' &&
      /^\d+$/.test(claims.sub) &&
      Number.isInteger(claims.tv) &&
      typeof claims.jti === 'string' &&
      Number.isInteger(claims.exp) &&
      claims.exp > Math.floor(Date.now() / 1000);
    return valid ? claims : null;
  } catch {
    return null;
  }
}

export function findTokenUser(db, claims) {
  return (
    db
      .prepare(
        `SELECT id, username, display_name, role, status, created_at, last_login_at, email, registered_via, token_version
         FROM users
         WHERE id = ? AND token_version = ? AND status = 'active'
           AND NOT EXISTS (SELECT 1 FROM revoked_tokens WHERE jti = ?)`,
      )
      .get(Number(claims.sub), claims.tv, claims.jti) ?? null
  );
}

export function revokeToken(db, claims) {
  db.prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)').run(claims.jti, claims.exp * 1000);
}

export function revokeUserTokens(db, userId) {
  db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(userId);
}

export function pruneRevokedTokens(db) {
  return db.prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?').run(Date.now()).changes;
}

const cookieOptions = (config) => ({ httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/' });

export function setTokenCookie(res, { token, expiresAt }, config) {
  res.cookie(TOKEN_COOKIE, token, { ...cookieOptions(config), expires: new Date(expiresAt) });
}

export function clearTokenCookie(res, config, name = TOKEN_COOKIE) {
  res.clearCookie(name, cookieOptions(config));
}

export function clearLegacyCookie(req, res, config) {
  if (readCookie(req, LEGACY_COOKIE) !== null) clearTokenCookie(res, config, LEGACY_COOKIE);
}

export function readBearer(req) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '');
  return match ? match[1] : null;
}

export function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
