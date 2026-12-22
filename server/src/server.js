import { createApp } from './app.js';
import { pruneRevokedTokens } from './auth/jwt.js';
import { loadConfig } from './config.js';
import { createContentSync } from './content/sync.js';
import { openDatabase } from './db.js';
import { createMailer } from './mail.js';
import { pruneEmailCodes } from './routes/register.js';

const config = loadConfig();
const db = openDatabase(config.dbPath);

const contentSync = createContentSync({ db, config });
if (config.cms.url) console.log(`教程来源：内容管理系统 ${config.cms.url}`);
else console.log(`教程来源：本地目录 ${config.contentDir}`);
contentSync.startup();
const prune = () => {
  pruneRevokedTokens(db);
  pruneEmailCodes(db);
};
prune();
setInterval(prune, 60 * 60 * 1000).unref();

const mailer = createMailer(config.mail, { production: config.production });
if (!config.registrationEnabled) console.log('注册已关闭（REGISTRATION_ENABLED=false）');
else if (!mailer.configured) console.log('未配置发信邮箱（SMTP_*），注册暂不开放');
else console.log(`注册已开放，验证码发信方式：${config.mail.transport}`);

const app = createApp({ db, config, mailer, contentSync });
const server = app.listen(config.port, config.host, () => {
  console.log(`API 已启动：http://${config.host}:${config.port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
