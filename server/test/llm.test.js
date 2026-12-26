import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createLlm } from '../src/ai/llm.js';

const FAKE_CODEX = fileURLToPath(new URL('./fixtures/fake-codex.js', import.meta.url));
const MESSAGES = [
  { role: 'system', content: '你是助教' },
  { role: 'user', content: '为什么报错' },
];

function fakeLlm(mode, timeoutMs = 10_000) {
  const ai = { apiKey: 'test', baseUrl: 'http://127.0.0.1:9', model: 'test-model', reasoningEffort: 'low', timeoutMs };
  return createLlm(ai, { command: [process.execPath, FAKE_CODEX, mode] });
}

async function collect(stream, events = []) {
  for await (const event of stream) events.push(event);
  return events;
}

const homes = async () => (await readdir(tmpdir())).filter((name) => name.startsWith('ai-academy-codex-'));

describe('Codex 流式输出', { concurrency: false }, () => {
  test('逐段返回正文，不重复已流式输出的消息，并带上用量', async () => {
    const before = await homes();
    assert.deepEqual(await collect(fakeLlm('ok').stream(MESSAGES)), [
      { type: 'thinking' },
      { type: 'delta', text: '先看' },
      { type: 'delta', text: '报错' },
      { type: 'delta', text: '\n\n你是助教|为什么报错' },
      { type: 'usage', usage: { prompt_tokens: 12, completion_tokens: 6 } },
    ]);
    assert.deepEqual(await homes(), before);
  });

  test('上游返回 401：给出明确提示', async () => {
    await assert.rejects(collect(fakeLlm('unauthorized').stream(MESSAGES)), { status: 401, message: 'AI 服务密钥无效，请联系管理员' });
  });

  test('输出到一半断线：报错，不重复输出', async () => {
    const events = [];
    await assert.rejects(collect(fakeLlm('dropped').stream(MESSAGES), events), { message: 'AI 的回答中断了，请再试一次' });
    assert.equal(events.filter((event) => event.type === 'delta').length, 1);
  });

  test('超时：结束子进程并提示超时', async () => {
    await assert.rejects(collect(fakeLlm('hang', 1500).stream(MESSAGES)), { message: 'AI 服务响应超时，请稍后再试' });
  });

  test('用户停止：立即结束并清理临时目录', async () => {
    const before = await homes();
    const controller = new AbortController();
    await assert.rejects(async () => {
      for await (const event of fakeLlm('hang').stream(MESSAGES, { signal: controller.signal })) {
        if (event.type === 'delta') controller.abort();
      }
    }, { name: 'AbortError' });
    assert.deepEqual(await homes(), before);
  });
});
