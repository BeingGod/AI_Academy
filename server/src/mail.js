import nodemailer from 'nodemailer';

export function createMailer(mailConfig, { production = false } = {}) {
  if (mailConfig.transport === 'log') {
    if (production) {
      console.error('MAIL_TRANSPORT=log 仅用于开发环境，生产环境已禁用发信');
      return { configured: false, async send() {} };
    }
    return {
      configured: true,
      async send(message) {
        console.log(`[mail:log] To: ${message.to}\nSubject: ${message.subject}\n${message.text}`);
      },
    };
  }

  const { host, port, secure, user, pass, from } = mailConfig;
  if (!host || !user || !pass || !from) return { configured: false, async send() {} };

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return {
    configured: true,
    async send(message) {
      await transporter.sendMail({ from: `"智学 AI" <${from}>`, ...message });
    },
  };
}

const SITE = '智学 AI';

export function registrationCodeMail(code, ttlMinutes) {
  return {
    subject: `【${SITE}】注册验证码 ${code}`,
    text:
      `你好！\n\n你正在注册 ${SITE}，验证码为：${code}\n\n` +
      `验证码 ${ttlMinutes} 分钟内有效，请勿泄露给他人。\n如果这不是你本人的操作，请忽略本邮件。\n\n— ${SITE}`,
  };
}

export function alreadyRegisteredMail() {
  return {
    subject: `【${SITE}】该邮箱已注册`,
    text:
      `你好！\n\n有人（可能是你本人）尝试使用这个邮箱注册 ${SITE}，但该邮箱已经绑定了一个账号。\n\n` +
      `你可以直接用原来的用户名登录；如果忘记了用户名或密码，请联系管理员。\n如果这不是你本人的操作，请忽略本邮件。\n\n— ${SITE}`,
  };
}
