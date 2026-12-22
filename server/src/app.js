import express from 'express';
import { resolveJwtSecret } from './auth/jwt.js';
import { authMiddleware, csrfGuard, requireAdmin, requireUser } from './auth/middleware.js';
import { errorHandler, sendError } from './http.js';
import { createLlm } from './ai/llm.js';
import { adminRouter } from './routes/admin.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { cmsRouter } from './routes/cms.js';
import { contentRouter } from './routes/content.js';
import { gameRouter } from './routes/game.js';
import { meRouter } from './routes/me.js';
import { registerRouter } from './routes/register.js';
import { createMailer } from './mail.js';
import { createContentSync } from './content/sync.js';

export function createApp({
  db,
  config,
  mailer = createMailer(config.mail, { production: config.production }),
  llm = createLlm(config.ai),
  contentSync = createContentSync({ db, config }),
}) {
  config.jwtSecret = resolveJwtSecret(db, config.jwtSecret);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json({ limit: '32kb' }));
  app.use('/api', csrfGuard);
  app.use('/api', authMiddleware(db, config));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', contentRouter(db));
  app.use('/api/auth', authRouter(db, config));
  app.use('/api/auth', registerRouter(db, config, mailer));
  app.use('/api/me', requireUser, meRouter(db));
  app.use('/api', gameRouter(db, config));
  app.use('/api/ai', aiRouter(db, config, llm));
  app.use('/api/cms', cmsRouter(config, contentSync));
  app.use('/api/admin', requireAdmin, adminRouter(db, contentSync));
  app.use('/api', (req, res) => sendError(res, 404, 'NOT_FOUND', '接口不存在'));
  app.use((req, res) => sendError(res, 404, 'NOT_FOUND', '找不到你要的内容'));
  app.use(errorHandler);
  return app;
}
