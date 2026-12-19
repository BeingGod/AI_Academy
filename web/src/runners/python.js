export const DEFAULT_TIMEOUT_MS = 10_000;

export class PythonRunner {
  constructor({ onStatus } = {}) {
    this.onStatus = onStatus ?? (() => {});
    this.worker = null;
    this.ready = null;
    this.current = null;
    this.nextId = 1;
  }

  start() {
    if (this.ready) return this.ready;
    this.onStatus('loading');
    this.worker = new Worker('/py-worker.js');
    this.ready = new Promise((resolve, reject) => {
      this.worker.onmessage = (event) => this.onMessage(event.data, resolve, reject);
      this.worker.onerror = (event) => {
        this.onStatus('error');
        reject(new Error(event.message || 'Python 运行环境加载失败'));
      };
    });
    this.ready.catch(() => this.reset());
    return this.ready;
  }

  onMessage(msg, resolve, reject) {
    if (msg.type === 'ready') {
      this.onStatus('ready');
      resolve();
      return;
    }
    if (msg.type === 'load-error') {
      this.onStatus('error');
      reject(new Error(msg.message));
      return;
    }
    const current = this.current;
    if (!current || msg.id !== current.id) return;
    if (msg.type === 'packages') {
      this.onStatus('packages', msg.names);
    } else if (msg.type === 'started') {
      this.onStatus('ready');
      current.timer = setTimeout(
        () => this.stop(`运行超过 ${current.timeoutMs / 1000} 秒，已强制停止（是否写了死循环？）`),
        current.timeoutMs,
      );
    } else if (msg.type === 'output') {
      current.onOutput(msg.stream, msg.text);
    } else if (msg.type === 'image') {
      current.onImage(msg.data);
    } else if (msg.type === 'done') {
      this.finish({ ok: msg.ok, error: msg.error, phase: msg.phase });
    }
  }

  finish(result) {
    const current = this.current;
    if (!current) return;
    clearTimeout(current.timer);
    this.current = null;
    current.resolve(result);
  }

  reset() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }

  async run(code, onOutput, { test = '', onImage = () => {}, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    if (this.current) this.stop('已中止上一次运行');
    await this.start();
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.current = { id, onOutput, onImage, resolve, timer: null, timeoutMs };
      this.worker.postMessage({ id, code, test });
    });
  }

  stop(reason = '已停止运行') {
    if (!this.current) return;
    this.reset();
    this.onStatus('idle');
    this.finish({ ok: false, error: reason, killed: true });
  }

  dispose() {
    if (this.current) this.stop();
    this.reset();
  }
}
