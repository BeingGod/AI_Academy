<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api, lessonPath } from '../api.js';
import { setTitle } from '../format.js';
import AiHint from '../components/AiHint.vue';
import CodeEditor from '../components/CodeEditor.vue';
import StatusBlock from '../components/StatusBlock.vue';
import { buildSrcdoc, newChannel } from '../runners/web.js';
import { PythonRunner } from '../runners/python.js';
import { PY_STATUS_TEXT } from '../runners/status.js';

const route = useRoute();
const example = ref(null);
const error = ref(null);
const code = ref('');
const srcdoc = ref('');
const logs = ref([]);
const running = ref(false);
const pyStatus = ref({ status: 'idle' });
const consoleEl = ref(null);
let channel = '';
let python = null;

const isPython = computed(() => example.value?.lang === 'python');
const outputText = computed(() =>
  logs.value
    .filter((item) => item.level !== 'image')
    .map((item) => item.text)
    .join('\n'),
);

const LANG_LABEL = { html: 'HTML', css: 'CSS', js: 'JavaScript', python: 'Python' };
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

function log(level, text, extra = {}) {
  logs.value.push({ level, text, ...extra });
  nextTick(() => {
    if (consoleEl.value) consoleEl.value.scrollTop = consoleEl.value.scrollHeight;
  });
}

function onMessage(event) {
  const data = event.data;
  if (!data || data.channel !== channel) return;
  log(data.level, data.text);
}

async function load() {
  error.value = null;
  example.value = null;
  const { course, lesson, n } = route.params;
  try {
    const data = await api(`${lessonPath(course, lesson)}/examples/${encodeURIComponent(n)}`);
    example.value = data.example;
    code.value = data.example.code;
    setTitle(`在线运行 - ${data.example.lesson.title}`);
    await nextTick();
    run();
  } catch (err) {
    error.value = err;
    setTitle(err.status === 404 ? '找不到这个实例' : '加载失败');
  }
}

async function run() {
  if (!example.value) return;
  logs.value = [];
  if (!isPython.value) {
    channel = newChannel();
    srcdoc.value = buildSrcdoc(example.value.lang, code.value, channel);
    return;
  }
  python ??= new PythonRunner({ onStatus: (status, detail) => (pyStatus.value = { status, detail }) });
  running.value = true;
  try {
    const result = await python.run(code.value, (stream, text) => log(stream, text.replace(/\n$/, '')), {
      onImage: (data) => log('image', '', { src: `data:image/png;base64,${data}` }),
    });
    if (!result.ok) log('error', result.error);
    else if (!logs.value.length) log('system', '（程序跑完了，不过没有输出任何内容）');
  } catch (err) {
    log('error', `Python 环境没加载成功：${err.message}`);
  } finally {
    running.value = false;
  }
}

function stop() {
  python?.stop();
}

function reset() {
  if (example.value) code.value = example.value.code;
}

onMounted(() => window.addEventListener('message', onMessage));
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage);
  python?.dispose();
});
watch(() => route.fullPath, load, { immediate: true });
</script>

<template>
  <StatusBlock v-if="!example" :loading="!error" :error="error" :retry="load" />
  <div v-else class="try-page">
    <div class="try-toolbar">
      <span class="title">
        <router-link :to="`/${example.course.slug}/${example.lesson.slug}`">{{ example.course.title }} › {{ example.lesson.title }}</router-link>
        · 实例 {{ example.n }}
      </span>
      <span v-if="isPython && pyStatus.status !== 'idle'" class="muted small">{{ PY_STATUS_TEXT(pyStatus) }}</span>
      <AiHint kind="example" :course="example.course.slug" :lesson="example.lesson.slug" :n="example.n" :code="code" :output="outputText" />
      <button class="btn btn-gray btn-sm" type="button" @click="reset">恢复代码</button>
      <button v-if="running" class="btn btn-danger btn-sm" type="button" @click="stop">停止</button>
      <button class="btn btn-sm" type="button" :disabled="running" @click="run">
        {{ running ? '运行中…' : '运行代码 ▶' }} <kbd>{{ isMac ? '⌘' : 'Ctrl' }}+Enter</kbd>
      </button>
    </div>
    <div class="try-panes">
      <section class="try-pane">
        <div class="pane-head"><span>源代码（{{ LANG_LABEL[example.lang] }}）</span><span>直接改就行</span></div>
        <CodeEditor v-model="code" :lang="example.lang" @run="run" />
      </section>
      <section class="try-pane">
        <div class="pane-head"><span>{{ isPython ? '运行结果' : '运行结果' }}</span></div>
        <iframe
          v-if="!isPython"
          class="result-frame"
          title="运行结果"
          sandbox="allow-scripts allow-modals"
          :srcdoc="srcdoc"
        ></iframe>
        <pre ref="consoleEl" class="console" :class="isPython ? 'full' : 'dock'"><template v-if="!isPython && !logs.length"><span class="system">控制台（console.log 的输出会显示在这里）</span></template><template v-for="(item, i) in logs" :key="i"><img v-if="item.level === 'image'" :src="item.src" alt="图表输出" /><div v-else :class="item.level">{{ item.text }}</div></template></pre>
      </section>
    </div>
  </div>
</template>
