import readline from 'node:readline';
import { hashPassword } from '../src/auth/password.js';
import { validatePassword, validateUsername } from '../src/auth/validation.js';
import { deleteUserSessions } from '../src/auth/sessions.js';
import { loadConfig } from '../src/config.js';
import { openDatabase } from '../src/db.js';
import { createUser, findUserByUsername } from '../src/users.js';

function usage() {
  console.error('用法：npm run create-admin -- <用户名> [--reset]');
  console.error('  密码从终端输入（不回显）；也可通过标准输入传入一行密码。');
  console.error('  --reset：用户已存在时重置其密码并设为管理员。');
  process.exit(2);
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.startsWith(question)) process.stdout.write(question);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function readPassword() {
  if (process.stdin.isTTY) {
    const first = await promptHidden('请输入密码：');
    const second = await promptHidden('请再次输入密码：');
    if (first !== second) throw new Error('两次输入的密码不一致');
    return first;
  }
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  return input.split(/\r?\n/)[0];
}

const args = process.argv.slice(2);
const reset = args.includes('--reset');
const username = args.find((arg) => !arg.startsWith('--'));
if (!username) usage();

try {
  validateUsername(username);
  const password = validatePassword(await readPassword());
  const passwordHash = await hashPassword(password);
  const db = openDatabase(loadConfig().dbPath);
  const existing = findUserByUsername(db, username);
  if (existing && !reset) throw new Error(`用户 ${username} 已存在；如需重置密码并设为管理员，请加 --reset`);
  if (existing) {
    db.prepare(
      `UPDATE users SET password_hash = ?, role = 'admin', status = 'active', failed_logins = 0, locked_until = NULL WHERE id = ?`,
    ).run(passwordHash, existing.id);
    deleteUserSessions(db, existing.id);
    console.log(`已重置管理员 ${existing.username} 的密码`);
  } else {
    createUser(db, { username, displayName: username, passwordHash, role: 'admin' });
    console.log(`已创建管理员 ${username}`);
  }
  db.close();
} catch (error) {
  console.error(`失败：${error.message}`);
  process.exit(1);
}
