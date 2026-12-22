import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/password.js';
import { loadConfig } from '../src/config.js';
import { createContentSync } from '../src/content/sync.js';
import { openDatabase } from '../src/db.js';
import { createUser } from '../src/users.js';

export const FIXTURE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'content');

export class Client {
  constructor(base) {
    this.base = base;
    this.cookie = null;
  }

  async request(method, url, body, headers = {}) {
    const requestHeaders = { ...headers };
    if (this.cookie) requestHeaders.cookie = this.cookie;
    let payload;
    if (method !== 'GET' && body !== undefined) {
      requestHeaders['content-type'] ??= 'application/json';
      payload = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const res = await fetch(this.base + url, { method, headers: requestHeaders, body: payload });
    const setCookie = res.headers.getSetCookie();
    for (const cookie of setCookie) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      if (pair.slice(0, index) === 'token') {
        const value = pair.slice(index + 1);
        this.cookie = value ? `token=${value}` : null;
      }
    }
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, body: json, headers: res.headers, setCookie };
  }

  get(url, headers) {
    return this.request('GET', url, undefined, headers);
  }

  post(url, body = {}, headers) {
    return this.request('POST', url, body, headers);
  }

  put(url, body = {}, headers) {
    return this.request('PUT', url, body, headers);
  }

  patch(url, body = {}, headers) {
    return this.request('PATCH', url, body, headers);
  }

  del(url, body = {}, headers) {
    return this.request('DELETE', url, body, headers);
  }
}

export async function startServer(overrides = {}) {
  const config = {
    ...loadConfig({}),
    dbPath: ':memory:',
    contentDir: FIXTURE_DIR,
    loginRateLimit: 1000,
    registerRateLimit: 1000,
    emailCodeRateLimit: 1000,
    ...overrides,
  };
  const { mailer = { configured: false, async send() {} }, llm = { configured: false } } = overrides;
  delete config.mailer;
  delete config.llm;
  const db = openDatabase(config.dbPath);
  const contentSync = createContentSync({ db, config, logger: { log() {}, error() {} }, debounceMs: 10 });
  await contentSync.run();
  const app = createApp({ db, config, mailer, llm, contentSync });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    db,
    config,
    base,
    client: () => new Client(base),
    async close() {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
      db.close();
    },
  };
}

export async function addUser(db, { username, password, role = 'user' }) {
  return createUser(db, { username, displayName: username, passwordHash: await hashPassword(password), role });
}

export async function loginAs(ctx, username, password) {
  const client = ctx.client();
  const res = await client.post('/api/auth/login', { username, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return client;
}
