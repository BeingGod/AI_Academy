import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { rootCertificates } from 'node:tls';

const codexPackage = createRequire(import.meta.url).resolve('@openai/codex/package.json');
const CODEX_COMMAND = [process.execPath, path.join(path.dirname(codexPackage), 'bin/codex.js'), 'app-server'];

export class LlmError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UPSTREAM_MESSAGES = {
  401: 'AI 服务密钥无效，请联系管理员',
  402: 'AI 服务余额不足，请联系管理员',
  429: 'AI 服务繁忙，请稍后再试',
};

function upstreamError(message) {
  const status = Number(String(message).match(/\b(40[12]|429|5\d\d)\b/)?.[1] ?? 0);
  if (UPSTREAM_MESSAGES[status]) return new LlmError(status, UPSTREAM_MESSAGES[status]);
  if (status >= 500) return new LlmError(status, 'AI 服务暂时不可用，请稍后再试');
  return new LlmError(0, 'AI 服务请求失败，请稍后再试');
}

function transcript(messages) {
  const turns = messages.filter((message) => message.role !== 'system');
  const current = turns.at(-1)?.content ?? '';
  const earlier = turns.slice(0, -1);
  if (!earlier.length) return current;
  const history = earlier.map((message) => `【${message.role === 'user' ? '学生' : '助教'}】${message.content}`).join('\n\n');
  return `【之前的对话】\n${history}\n\n【本轮】\n${current}`;
}

const codexConfig = (ai) => `model_provider = "deepseek"
web_search = "disabled"
project_doc_max_bytes = 0
check_for_update_on_startup = false

[model_providers.deepseek]
name = "DeepSeek"
base_url = ${JSON.stringify(ai.baseUrl)}
env_key = "DEEPSEEK_API_KEY"
wire_api = "responses"

[features]
shell_tool = false
unified_exec = false
view_image = false
image_generation = false
multi_agent = false
multi_agent_v2 = false
goals = false
memories = false
apps = false
plugins = false
default_mode_request_user_input = false

[skills]
include_instructions = false

[skills.bundled]
enabled = false

[history]
persistence = "none"

[analytics]
enabled = false

[feedback]
enabled = false
`;

function startCodex(command, home, ai, caFile) {
  const child = spawn(command[0], command.slice(1), {
    cwd: home,
    env: { PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin', HOME: home, CODEX_HOME: home, CODEX_CA_CERTIFICATE: caFile, DEEPSEEK_API_KEY: ai.apiKey },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const closed = new Promise((resolve) => {
    child.once('close', resolve);
    child.once('error', (error) => {
      console.error(`Codex 启动失败：${error.message}`);
      resolve();
    });
  });
  child.stdin.on('error', () => {});
  return {
    lines: createInterface({ input: child.stdout }),
    send: (message) => child.stdin.write(`${JSON.stringify(message)}\n`),
    kill: () => child.kill(),
    async close() {
      child.kill();
      const force = setTimeout(() => child.kill('SIGKILL'), 2000);
      await closed;
      clearTimeout(force);
    },
  };
}

export function createLlm(ai, { command = CODEX_COMMAND } = {}) {
  async function* run(codex, messages, home) {
    const instructions = messages.filter((message) => message.role === 'system').map((message) => message.content).join('\n\n');
    const streamed = new Set();
    let lastItem = null;
    let usage = null;
    codex.send({ id: 'initialize', method: 'initialize', params: { clientInfo: { name: 'ai_academy', title: null, version: '1.0.0' }, capabilities: null } });
    for await (const line of codex.lines) {
      const { id, method, params, result, error } = JSON.parse(line);
      if (error) {
        console.error(`Codex 请求 ${id} 失败：${String(error.message).slice(0, 300)}`);
        throw new LlmError(0, '无法启动 AI 助教，请稍后再试');
      }
      if (id === 'initialize') {
        codex.send({ method: 'initialized' });
        codex.send({
          id: 'thread',
          method: 'thread/start',
          params: { model: ai.model, cwd: home, approvalPolicy: 'never', sandbox: 'read-only', ephemeral: true, baseInstructions: instructions },
        });
      } else if (id === 'thread') {
        codex.send({
          id: 'turn',
          method: 'turn/start',
          params: { threadId: result.thread.id, effort: ai.reasoningEffort, input: [{ type: 'text', text: transcript(messages), text_elements: [] }] },
        });
      } else if (method === 'item/started' && params.item.type === 'reasoning') {
        yield { type: 'thinking' };
      } else if (method === 'item/agentMessage/delta' && params.delta) {
        const separator = lastItem && lastItem !== params.itemId ? '\n\n' : '';
        lastItem = params.itemId;
        streamed.add(params.itemId);
        yield { type: 'delta', text: separator + params.delta };
      } else if (method === 'item/completed' && params.item.type === 'agentMessage' && params.item.text && !streamed.has(params.item.id)) {
        const separator = lastItem ? '\n\n' : '';
        lastItem = params.item.id;
        yield { type: 'delta', text: separator + params.item.text };
      } else if (method === 'thread/tokenUsage/updated') {
        const { total } = params.tokenUsage;
        usage = { prompt_tokens: total.inputTokens, completion_tokens: total.outputTokens };
      } else if (method === 'error') {
        console.warn(`Codex：${String(params.error.message).slice(0, 300)}`);
        if (params.willRetry && lastItem) throw new LlmError(0, 'AI 的回答中断了，请再试一次');
      } else if (method === 'turn/completed') {
        if (usage) yield { type: 'usage', usage };
        if (params.turn.status === 'completed') return;
        const failure = params.turn.error;
        console.error(`Codex 运行失败：${String(failure?.message).slice(0, 300)}`);
        throw upstreamError(`${failure?.message} ${failure?.additionalDetails ?? ''}`);
      }
    }
    throw new LlmError(0, 'AI 服务请求失败，请稍后再试');
  }

  async function* stream(messages, { signal } = {}) {
    const home = await mkdtemp(path.join(tmpdir(), 'ai-academy-codex-'));
    const timeout = AbortSignal.timeout(ai.timeoutMs);
    const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
    let codex = null;
    try {
      const caFile = path.join(home, 'ca.pem');
      await writeFile(caFile, rootCertificates.join('\n'));
      await writeFile(path.join(home, 'config.toml'), codexConfig(ai));
      combined.throwIfAborted();
      codex = startCodex(command, home, ai, caFile);
      combined.addEventListener('abort', codex.kill, { once: true });
      yield* run(codex, messages, home);
    } catch (error) {
      if (signal?.aborted) throw signal.reason;
      if (timeout.aborted) throw new LlmError(0, 'AI 服务响应超时，请稍后再试');
      if (error instanceof LlmError) throw error;
      console.error(`Codex 运行出错：${String(error.message).slice(0, 300)}`);
      throw upstreamError(error.message);
    } finally {
      if (codex) {
        combined.removeEventListener('abort', codex.kill);
        await codex.close();
      }
      await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    }
  }

  return { configured: Boolean(ai.apiKey), stream };
}
