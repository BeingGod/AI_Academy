import { forbidden, HttpError, unauthorized } from '../http.js';
import {
  clearLegacyCookie,
  clearTokenCookie,
  findTokenUser,
  readBearer,
  readCookie,
  TOKEN_COOKIE,
  verifyToken,
} from './jwt.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? null,
    email: row.email ?? null,
    registeredVia: row.registered_via ?? 'admin',
  };
}

export function csrfGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', '请求须使用 application/json'));
  }
  const origin = req.headers.origin;
  if (origin) {
    let originHost = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (originHost !== req.headers.host) return next(forbidden('跨站请求已被拒绝', 'CROSS_ORIGIN'));
  }
  return next();
}

export function authMiddleware(db, config) {
  return (req, res, next) => {
    req.user = null;
    req.tokenClaims = null;
    clearLegacyCookie(req, res, config);
    const bearer = readBearer(req);
    const token = bearer ?? readCookie(req, TOKEN_COOKIE);
    if (!token) return next();
    const claims = verifyToken(token, config.jwtSecret);
    const user = claims && findTokenUser(db, claims);
    if (user) {
      req.user = user;
      req.tokenClaims = claims;
    } else if (!bearer) {
      clearTokenCookie(res, config);
    }
    return next();
  };
}

export function requireUser(req, res, next) {
  if (!req.user) return next(unauthorized());
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') return next(forbidden('需要管理员权限'));
  return next();
}
