import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function toInt(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function resolvePath(value, fallback) {
  if (value === ':memory:') return value;
  return path.resolve(ROOT_DIR, value || fallback);
}

export function loadConfig(env = process.env) {
  return {
    host: env.HOST || '127.0.0.1',
    port: toInt(env.PORT, 3000),
    dbPath: resolvePath(env.DB_PATH, 'data/app.db'),
    contentDir: resolvePath(env.CONTENT_DIR, 'content'),
    cms: {
      url: (env.CMS_URL || '').replace(/\/+$/, ''),
      token: env.CMS_TOKEN || '',
      webhookSecret: env.CMS_WEBHOOK_SECRET || '',
    },
    jwtSecret: env.JWT_SECRET || '',
    tokenTtlDays: toInt(env.JWT_TTL_DAYS ?? env.SESSION_TTL_DAYS, 7),
    cookieSecure: env.COOKIE_SECURE === 'true',
    trustProxy: env.TRUST_PROXY || 'loopback',
    loginRateLimit: toInt(env.LOGIN_RATE_LIMIT, 10),
    loginRateWindowMs: 15 * 60 * 1000,
    maxFailedLogins: 5,
    lockoutMs: 15 * 60 * 1000,
    registrationEnabled: env.REGISTRATION_ENABLED !== 'false',
    registerRateLimit: toInt(env.REGISTER_RATE_LIMIT, 10),
    emailCodeRateLimit: toInt(env.EMAIL_CODE_RATE_LIMIT, 10),
    emailCodeDailyCap: toInt(env.EMAIL_CODE_DAILY_CAP, 200),
    emailCodePerEmailHourly: 5,
    emailCodeCooldownMs: 60 * 1000,
    emailCodeTtlMs: 10 * 60 * 1000,
    emailCodeMaxAttempts: 5,
    quizCooldownMs: toInt(env.QUIZ_COOLDOWN_MINUTES, 10) * 60 * 1000,
    quizTtlMs: 60 * 60 * 1000,
    skipQuizSize: 10,
    skipPassRatio: 0.9,
    mail: {
      transport: env.MAIL_TRANSPORT || 'smtp',
      host: env.SMTP_HOST || '',
      port: toInt(env.SMTP_PORT, 465),
      secure: env.SMTP_SECURE !== 'false',
      user: env.SMTP_USER || '',
      pass: env.SMTP_PASS || '',
      from: env.MAIL_FROM || env.SMTP_USER || '',
    },
    ai: {
      enabled: env.AI_ENABLED !== 'false',
      apiKey: env.DEEPSEEK_API_KEY || '',
      baseUrl: (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, ''),
      model: env.DEEPSEEK_MODEL || 'deepseek-flash',
      reasoningEffort: env.DEEPSEEK_REASONING_EFFORT || 'low',
      timeoutMs: toInt(env.AI_TIMEOUT_SECONDS, 90) * 1000,
      userDailyLimit: toInt(env.AI_USER_DAILY_LIMIT, 50),
      globalDailyCap: toInt(env.AI_GLOBAL_DAILY_CAP, 2000),
      perMinuteLimit: toInt(env.AI_PER_MINUTE_LIMIT, 6),
    },
    production: env.NODE_ENV === 'production',
  };
}
