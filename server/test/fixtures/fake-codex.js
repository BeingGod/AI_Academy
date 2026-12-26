import { createInterface } from 'node:readline';

const mode = process.argv[2];
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
const delta = (itemId, text) => send({ method: 'item/agentMessage/delta', params: { itemId, delta: text } });
const finish = (turn) => send({ method: 'turn/completed', params: { turn } });

createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  if (method === 'initialize') send({ id, result: {} });
  if (method === 'thread/start') send({ id, result: { thread: { id: params.baseInstructions } } });
  if (method !== 'turn/start') return;
  send({ id, result: {} });
  if (mode === 'unauthorized') {
    finish({ status: 'failed', error: { message: 'unexpected status 401 Unauthorized', additionalDetails: null } });
    return;
  }
  send({ method: 'item/started', params: { item: { type: 'reasoning', id: 'r1' } } });
  delta('m1', '先看');
  if (mode === 'hang') return;
  if (mode === 'dropped') {
    send({ method: 'error', params: { error: { message: 'stream disconnected' }, willRetry: true } });
    delta('m2', '先看');
    return;
  }
  delta('m1', '报错');
  send({ method: 'item/completed', params: { item: { type: 'agentMessage', id: 'm1', text: '先看报错' } } });
  send({ method: 'item/completed', params: { item: { type: 'agentMessage', id: 'm2', text: `${params.threadId}|${params.input[0].text}` } } });
  send({ method: 'thread/tokenUsage/updated', params: { tokenUsage: { total: { inputTokens: 12, outputTokens: 6 } } } });
  finish({ status: 'completed', error: null });
});
