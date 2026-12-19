import { createApp } from './app.js';
import { pruneExpiredSessions } from './auth/sessions.js';
import { loadConfig } from './config.js';
import { reindex } from './content/indexer.js';
import { openDatabase } from './db.js';
import { createMailer } from './mail.js';
import { pruneEmailCodes } from './routes/register.js';

const config = loadConfig();
const db = openDatabase(config.dbPath);

try {
  const result = reindex(db, config.contentDir);
  console.log(
    `教程索引完成：${result.courses} 个关卡，${result.lessons} 个章节，${result.questions} 道题，${result.challenges} 个编程挑战，用时 ${result.durationMs} ms`,
  );
} catch (error) {
  console.error(`教程索引失败，继续使用已有索引：${error.message}`);
}
const prune = () => {
  pruneExpiredSessions(db);
  pruneEmailCodes(db);
};
prune();
setInterval(prune, 60 * 60 * 1000).unref();

const mailer = createMailer(config.mail, { production: config.production });
if (!config.registrationEnabled) console.log('注册已关闭（REGISTRATION_ENABLED=false）');
else if (!mailer.configured) console.log('未配置发信邮箱（SMTP_*），注册暂不开放');
else console.log(`注册已开放，验证码发信方式：${config.mail.transport}`);

const app = createApp({ db, config, mailer });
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
