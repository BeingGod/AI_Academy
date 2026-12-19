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

function upstreamError(status) {
  const message = UPSTREAM_MESSAGES[status] ?? (status >= 500 ? 'AI 服务暂时不可用，请稍后再试' : `AI 服务请求失败（${status}）`);
  return new LlmError(status, message);
}

export function createLlm(ai) {
  async function* stream(messages, { signal } = {}) {
    const signals = [AbortSignal.timeout(ai.timeoutMs)];
    if (signal) signals.push(signal);
    let res;
    try {
      res = await fetch(`${ai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ai.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ai.model,
          messages,
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: ai.maxTokens,
          reasoning_effort: ai.reasoningEffort,
        }),
        signal: AbortSignal.any(signals),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new LlmError(0, error.name === 'TimeoutError' ? 'AI 服务响应超时，请稍后再试' : '无法连接 AI 服务，请稍后再试');
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`DeepSeek 请求失败：${res.status} ${detail.slice(0, 300)}`);
      throw upstreamError(res.status);
    }

    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of res.body) {
      buffer += decoder.decode(chunk, { stream: true });
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        let json;
        try {
          json = JSON.parse(data);
        } catch {
          continue;
        }
        const delta = json.choices?.[0]?.delta;
        if (delta?.reasoning_content) yield { type: 'thinking' };
        if (delta?.content) yield { type: 'delta', text: delta.content };
        if (json.usage) yield { type: 'usage', usage: json.usage };
      }
    }
  }

  return { configured: Boolean(ai.apiKey), stream };
}
