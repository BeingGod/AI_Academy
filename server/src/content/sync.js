// 教程索引同步：同一时间只运行一次重建；运行中收到的请求合并为结束后的下一次；Webhook 通知防抖后再重建。
import { setMeta } from '../db.js';
import { reindex } from './indexer.js';

const STARTUP_RETRY_MS = 15 * 1000;
const STARTUP_MAX_ATTEMPTS = 40;

export function createContentSync({ db, config, logger = console, debounceMs = 3000 }) {
  let current = null;
  let queued = null;
  let timer = null;

  async function runOnce() {
    try {
      const result = await reindex(db, config);
      setMeta(db, 'index_error', '');
      return result;
    } catch (error) {
      setMeta(db, 'index_error', JSON.stringify({ message: error.message, at: Date.now() }));
      throw error;
    }
  }

  function run() {
    if (!current) {
      current = runOnce().finally(() => {
        current = null;
      });
      return current;
    }
    if (!queued) {
      queued = current
        .catch(() => {})
        .then(() => {
          queued = null;
          return run();
        });
    }
    return queued;
  }

  function report(result, reason) {
    logger.log(
      `教程索引完成（${reason}）：${result.courses} 个关卡，${result.lessons} 个章节，${result.questions} 道题，${result.exercises} 道编程练习，${result.challenges} 个编程挑战，用时 ${result.durationMs} ms`,
    );
  }

  function schedule(reason = '内容变更') {
    clearTimeout(timer);
    timer = setTimeout(() => {
      run().then(
        (result) => report(result, reason),
        (error) => logger.error(`教程索引失败（${reason}），继续使用已有索引：${error.message}`),
      );
    }, debounceMs);
    timer.unref?.();
  }

  async function startup() {
    for (let attempt = 1; attempt <= STARTUP_MAX_ATTEMPTS; attempt += 1) {
      try {
        report(await run(), '启动');
        return;
      } catch (error) {
        logger.error(`教程索引失败（启动，第 ${attempt} 次），继续使用已有索引：${error.message}`);
        if (!config.cms?.url) return;
        await new Promise((resolve) => setTimeout(resolve, STARTUP_RETRY_MS).unref());
      }
    }
  }

  return { run, schedule, startup, source: config.cms?.url ? 'cms' : 'dir' };
}
