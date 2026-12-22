import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { rootCertificates } from 'node:tls';
import { Codex } from '@openai/codex-sdk';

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

export function createLlm(ai) {
  async function* stream(messages, { signal } = {}) {
    const home = await mkdtemp(path.join(tmpdir(), 'ai-academy-codex-'));
    const signals = [AbortSignal.timeout(ai.timeoutMs)];
    if (signal) signals.push(signal);
    const combined = AbortSignal.any(signals);
    try {
      const instructions = path.join(home, 'instructions.md');
      await writeFile(instructions, messages.filter((message) => message.role === 'system').map((message) => message.content).join('\n\n'));
      const caFile = path.join(home, 'ca.pem');
      await writeFile(caFile, rootCertificates.join('\n'));
      const codex = new Codex({
        env: { PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin', HOME: home, CODEX_HOME: home, CODEX_CA_CERTIFICATE: caFile, DEEPSEEK_API_KEY: ai.apiKey },
        config: {
          model_provider: 'deepseek',
          model_providers: {
            deepseek: { name: 'DeepSeek', base_url: ai.baseUrl, env_key: 'DEEPSEEK_API_KEY', wire_api: 'responses' },
          },
          model_instructions_file: instructions,
          features: {
            shell_tool: false,
            unified_exec: false,
            view_image: false,
            image_generation: false,
            multi_agent: false,
            multi_agent_v2: false,
            goals: false,
            memories: false,
            apps: false,
            plugins: false,
            default_mode_request_user_input: false,
          },
          project_doc_max_bytes: 0,
          skills: { include_instructions: false, bundled: { enabled: false } },
          history: { persistence: 'none' },
          analytics: { enabled: false },
          feedback: { enabled: false },
          check_for_update_on_startup: false,
        },
      });
      const thread = codex.startThread({
        model: ai.model,
        modelReasoningEffort: ai.reasoningEffort,
        sandboxMode: 'read-only',
        workingDirectory: home,
        skipGitRepoCheck: true,
        approvalPolicy: 'never',
        webSearchMode: 'disabled',
        networkAccessEnabled: false,
      });
      let events;
      try {
        ({ events } = await thread.runStreamed(transcript(messages), { signal: combined }));
      } catch (error) {
        if (signal?.aborted) throw error;
        throw new LlmError(0, '无法启动 AI 助教，请稍后再试');
      }
      try {
        for await (const event of events) {
          if (event.type === 'item.started' || event.type === 'item.updated' || event.type === 'item.completed') {
            if (event.item.type === 'reasoning') yield { type: 'thinking' };
            else if (event.type === 'item.completed' && event.item.type === 'agent_message' && event.item.text) {
              yield { type: 'delta', text: event.item.text };
            }
          } else if (event.type === 'turn.completed') {
            yield { type: 'usage', usage: { prompt_tokens: event.usage.input_tokens, completion_tokens: event.usage.output_tokens } };
            return;
          } else if (event.type === 'turn.failed') {
            console.error(`Codex 运行失败：${String(event.error?.message).slice(0, 300)}`);
            throw upstreamError(event.error?.message);
          } else if (event.type === 'error') {
            console.warn(`Codex：${String(event.message).slice(0, 300)}`);
          }
        }
      } catch (error) {
        if (error instanceof LlmError || signal?.aborted) throw error;
        if (error.name === 'TimeoutError' || combined.aborted) throw new LlmError(0, 'AI 服务响应超时，请稍后再试');
        console.error(`Codex 运行出错：${String(error.message).slice(0, 300)}`);
        throw upstreamError(error.message);
      }
    } finally {
      await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    }
  }

  return { configured: Boolean(ai.apiKey), stream };
}
