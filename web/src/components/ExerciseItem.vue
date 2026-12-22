<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { api } from '../api.js';
import { applyGameState, session } from '../session.js';
import { PythonRunner } from '../runners/python.js';
import { PY_STATUS_TEXT } from '../runners/status.js';
import AiHint from './AiHint.vue';
import CodeEditor from './CodeEditor.vue';

const props = defineProps({
  course: { type: String, required: true },
  exercise: { type: Object, required: true },
});
const emit = defineEmits(['passed']);

const draftKey = `academy:exercise:${props.course}:${props.exercise.id}`;
const code = ref(localStorage.getItem(draftKey) ?? props.exercise.code ?? props.exercise.starter);
const logs = ref([]);
const running = ref(false);
const pyStatus = ref({ status: 'idle' });
const consoleEl = ref(null);
let python = null;

const outputText = computed(() =>
  logs.value
    .filter((item) => item.level !== 'image')
    .map((item) => item.text)
    .join('\n'),
);

watch(code, (value) => localStorage.setItem(draftKey, value));

function log(level, text, extra = {}) {
  logs.value.push({ level, text, ...extra });
  nextTick(() => {
    if (consoleEl.value) consoleEl.value.scrollTop = consoleEl.value.scrollHeight;
  });
}

function lastLine(text) {
  const lines = String(text).trim().split('\n');
  return lines[lines.length - 1];
}

async function execute(withTest) {
  if (running.value) return;
  logs.value = [];
  running.value = true;
  python ??= new PythonRunner({ onStatus: (status, detail) => (pyStatus.value = { status, detail }) });
  try {
    const result = await python.run(code.value, (stream, text) => log(stream, text.replace(/\n$/, '')), {
      test: withTest ? props.exercise.test : '',
      onImage: (data) => log('image', '', { src: `data:image/png;base64,${data}` }),
      timeoutMs: props.exercise.timeoutMs,
    });
    if (!result.ok && result.phase === 'test') {
      log('error', `❌ 还没通过：${lastLine(result.error).replace(/^AssertionError:?\s*/, '') || '结果和要求不一致'}`);
    } else if (!result.ok) {
      log('error', result.error);
    } else if (withTest) {
      log('pass', '✅ 全部测试通过');
      await submitPass();
    } else {
      log('system', '（运行完了。点「提交」检查答案对不对）');
    }
  } catch (err) {
    log('error', `Python 环境没加载成功：${err.message}`);
  } finally {
    running.value = false;
  }
}

async function submitPass() {
  if (!session.user) {
    log('info', '登录后再提交一次，就能记下来，还能拿经验。');
    return;
  }
  try {
    const path = `/courses/${encodeURIComponent(props.course)}/exercises/${encodeURIComponent(props.exercise.id)}/pass`;
    const data = await api(path, { method: 'POST', body: { code: code.value } });
    applyGameState(data.state);
    if (data.xpGained) log('info', `+${data.xpGained} 经验`);
    emit('passed', props.exercise.id);
  } catch (err) {
    log('error', `没能记下来：${err.message}`);
  }
}

function reset() {
  if (confirm('要恢复成初始代码吗？你现在写的代码会被覆盖。')) code.value = props.exercise.starter;
}

onBeforeUnmount(() => python?.dispose());
</script>

<template>
  <div class="exercise-body">
    <div class="article exercise-desc" v-html="exercise.html"></div>
    <CodeEditor v-model="code" lang="python" @run="execute(false)" />
    <div class="exercise-actions">
      <button class="btn btn-sm" type="button" :disabled="running" @click="execute(true)">提交</button>
      <button class="btn btn-plain btn-sm" type="button" :disabled="running" @click="execute(false)">运行</button>
      <button v-if="running" class="btn btn-danger btn-sm" type="button" @click="python?.stop()">停止</button>
      <button class="btn btn-gray btn-sm" type="button" :disabled="running" @click="reset">恢复初始代码</button>
      <AiHint kind="exercise" :course="course" :exercise="exercise.id" :code="code" :output="outputText" />
      <span v-if="!['idle', 'ready'].includes(pyStatus.status)" class="muted small">{{ PY_STATUS_TEXT(pyStatus) }}</span>
    </div>
    <div v-if="logs.length" ref="consoleEl" class="console exercise-console" aria-live="polite">
      <template v-for="(item, i) in logs" :key="i">
        <img v-if="item.level === 'image'" :src="item.src" alt="图表输出" />
        <div v-else :class="item.level">{{ item.text }}</div>
      </template>
    </div>
  </div>
</template>
