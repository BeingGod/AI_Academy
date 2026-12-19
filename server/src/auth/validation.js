import { badRequest } from '../http.js';

const USERNAME_RE = /^[A-Za-z0-9_]{3,32}$/;

export function validateUsername(value) {
  if (typeof value !== 'string' || !USERNAME_RE.test(value)) {
    throw badRequest('用户名只能用字母、数字或下划线，长度 3–32 位', 'INVALID_USERNAME');
  }
  return value;
}

export function validatePassword(value, label = '密码') {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw badRequest(`${label}长度要在 8–128 个字符之间`, 'INVALID_PASSWORD');
  }
  return value;
}

export function validateDisplayName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || [...name].length > 32) throw badRequest('显示名称要在 1–32 个字符之间', 'INVALID_DISPLAY_NAME');
  return name;
}

export function validateRole(value) {
  if (value !== 'user' && value !== 'admin') throw badRequest('角色只能是 user 或 admin', 'INVALID_ROLE');
  return value;
}

export function validateStatus(value) {
  if (value !== 'active' && value !== 'disabled') throw badRequest('状态只能是 active 或 disabled', 'INVALID_STATUS');
  return value;
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export function validateEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_RE.test(email) || email.split('@')[0].length > 64) {
    throw badRequest('邮箱地址好像不对，再检查一下', 'INVALID_EMAIL');
  }
  return email;
}

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'root', 'system', 'sys', 'superuser', 'support', 'staff',
  'academy', 'ai_academy', 'official', 'moderator', 'webmaster', 'postmaster', 'api', 'www', 'mail', 'null', 'undefined',
]);

export function validateNewUsername(value) {
  const username = validateUsername(value);
  if (RESERVED_USERNAMES.has(username.toLowerCase())) {
    throw badRequest('这个用户名是系统保留的，换一个吧', 'RESERVED_USERNAME');
  }
  return username;
}

const WEAK_PASSWORDS = new Set([
  '12345678', '123456789', '1234567890', '0123456789', '87654321', '987654321', '11111111', '00000000',
  '88888888', '66666666', '12341234', '123123123', '11223344', '147258369', '5201314520', '1qaz2wsx',
  'password', 'password1', 'password123', 'passw0rd', 'qwerty123', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm123',
  'abcd1234', 'abc12345', 'abc123456', 'a1234567', 'a12345678', 'aa123456', 'qq123456', 'iloveyou',
  'admin123', 'woaini1314', 'academy1', 'academy123', 'welcome1', 'letmein1',
]);

export function validateNewPassword(value, username) {
  const password = validatePassword(value);
  const lower = password.toLowerCase();
  if (WEAK_PASSWORDS.has(lower) || /^(.)\1+$/.test(password)) {
    throw badRequest('这个密码太简单了，换一个不容易被猜到的吧', 'WEAK_PASSWORD');
  }
  if (username && lower.includes(username.toLowerCase())) {
    throw badRequest('密码里不能包含用户名', 'WEAK_PASSWORD');
  }
  return password;
}

export function validateEmailCode(value) {
  const code = typeof value === 'string' ? value.trim() : '';
  if (!/^\d{6}$/.test(code)) throw badRequest('请输入邮件中的 6 位数字验证码', 'INVALID_CODE');
  return code;
}
