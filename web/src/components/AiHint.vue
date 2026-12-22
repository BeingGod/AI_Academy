<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { aiState, loadAiStatus, quotaText, streamAi } from '../ai.js';
import { session } from '../session.js';
import AiAnswer from './AiAnswer.vue';

const props = defineProps({
  kind: { type: String, required: true },
  course: { type: String, required: true },
  lesson: { type: String, default: '' },
  n: { type: Number, default: 0 },
  exercise: { type: String, default: '' },
  code: { type: String, default: '' },
  output: { type: String, default: '' },
});

const route = useRoute();
const open = ref(false);
const status = ref('idle');
const answer = ref('');
const error = ref('');
const asked = ref('');
const question = ref('');
let controller = null;

const busy = computed(() => ['waiting', 'thinking', 'streaming'].includes(status.value));

async function ask(text = '') {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  open.value = true;
  answer.value = '';
  error.value = '';
  asked.value = text;
  status.value = 'waiting';
  try {
    await streamAi(
      '/ai/hint',
      { kind: props.kind, course: props.course, lesson: props.lesson || undefined, n: props.n || undefined, exercise: props.exercise || undefined, code: props.code, output: props.output, question: text },
      {
        signal,
        onEvent(event) {
          if (event.type === 'thinking') status.value = 'thinking';
          else if (event.type === 'delta') {
            status.value = 'streaming';
            answer.value += event.text;
          } else if (event.type === 'error') {
            error.value = event.message;
            status.value = 'error';
          } else if (event.type === 'done') status.value = 'done';
        },
      },
    );
    if (!signal.aborted && busy.value) status.value = 'done';
  } catch (err) {
    if (signal.aborted) return;
    error.value = err.message;
    status.value = 'error';
  }
}

function start() {
  if (session.user) ask();
  else open.value = true;
}

function submit() {
  if (busy.value) return;
  const text = question.value.trim();
  question.value = '';
  ask(text);
}

function stop() {
  controller?.abort();
  status.value = 'done';
}

function close() {
  stop();
  open.value = false;
}

watch(() => route.fullPath, close);
watch(open, (value) => document.body.classList.toggle('ai-drawer-open', value));
onMounted(() => loadAiStatus());
onBeforeUnmount(() => {
  controller?.abort();
  document.body.classList.remove('ai-drawer-open');
});
</script>

<template>
  <button v-if="aiState.enabled" class="btn btn-ai btn-sm" type="button" :disabled="busy" title="让 AI 助教看看你的代码和运行结果" @click="start">🤖 AI 提示</button>
  <Teleport to="body">
    <aside v-if="open" class="ai-drawer" role="dialog" aria-label="AI 助教">
      <header class="ai-drawer-head">
        <strong>🤖 AI 助教</strong>
        <span class="muted small">{{ quotaText() }}</span>
        <button class="ai-close" type="button" aria-label="关闭" @click="close">×</button>
      </header>
      <div class="ai-drawer-body">
        <template v-if="!session.user">
          <p>登录之后，AI 助教就能看看你的代码和运行结果，给你一些提示。</p>
          <router-link class="btn btn-sm" :to="{ name: 'login', query: { redirect: route.fullPath } }">去登录</router-link>
        </template>
        <template v-else>
          <div v-if="asked" class="ai-question">{{ asked }}</div>
          <div v-if="status === 'waiting'" class="ai-waiting">正在把你的代码和运行结果发给 AI 助教…</div>
          <div v-else-if="status === 'thinking' && !answer" class="ai-waiting">AI 正在思考…</div>
          <AiAnswer v-if="answer" :text="answer" :streaming="status === 'streaming'" />
          <p v-if="error" class="error-text small">{{ error }}</p>
          <p v-if="status === 'done' || status === 'error'" class="muted small ai-note">
            提示是根据你现在的代码和运行结果给的{{ kind !== 'example' ? '，不会直接告诉你完整答案' : '' }}。AI 也会出错，记得自己动手验证一下。
          </p>
        </template>
      </div>
      <form v-if="session.user" class="ai-drawer-foot" @submit.prevent="submit">
        <textarea
          v-model="question"
          maxlength="500"
          rows="2"
          placeholder="还有疑问？比如：这个报错是什么意思？（Ctrl+Enter 发送）"
          @keydown.enter.ctrl.prevent="submit"
          @keydown.enter.meta.prevent="submit"
        ></textarea>
        <div class="ai-foot-actions">
          <button v-if="busy" class="btn btn-danger btn-sm" type="button" @click="stop">停止</button>
          <button class="btn btn-sm" type="submit" :disabled="busy">{{ question.trim() ? '发送问题' : '重新看看我的代码' }}</button>
        </div>
      </form>
    </aside>
  </Teleport>
</template>
