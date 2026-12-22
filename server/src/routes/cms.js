import crypto from 'node:crypto';
import { Router } from 'express';
import { HttpError } from '../http.js';

function sameSecret(actual, expected) {
  const left = crypto.createHash('sha256').update(String(actual ?? '')).digest();
  const right = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(left, right);
}

// Directus Flow 在教程内容变更后调用；nginx 不对外暴露此接口，只在 compose 内网可达
export function cmsRouter(config, contentSync) {
  const router = Router();
  router.post('/webhook', (req, res) => {
    const secret = config.cms?.webhookSecret;
    if (!secret || !sameSecret(req.get('x-cms-secret'), secret)) throw new HttpError(401, 'UNAUTHORIZED', '签名不正确');
    const what = typeof req.body?.event === 'string' ? req.body.event.slice(0, 80) : '';
    contentSync.schedule(what ? `内容管理系统：${what}` : '内容管理系统');
    res.status(202).json({ ok: true });
  });
  return router;
}
