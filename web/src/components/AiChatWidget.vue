<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api, lessonPath } from '../api.js';
import { aiChat, aiState, loadAiStatus, quotaText, streamAi } from '../ai.js';
import { session } from '../session.js';
import AiAnswer from './AiAnswer.vue';

const STORE_KEY = 'academy:ask';
const SUGGESTIONS = ['列表和元组有什么区别？', '什么是过拟合，怎么避免？', 'DataFrame 怎么筛选行？', 'RAG 是怎么工作的？'];

const route = useRoute();
const messages = ref(restore());
const input = ref('');
const contextLabel = ref('');
const useContext = ref(true);
const listEl = ref(null);
const inputEl = ref(null);
let controller = null;

const visible = computed(() => aiState.enabled && !route.meta.fullWidth);
const busy = computed(() => messages.value.some((item) => ['waiting', 'thinking', 'streaming'].includes(item.status)));
const routeContext = computed(() =>
  route.name === 'lesson' ? { course: String(route.params.course), lesson: String(route.params.lesson) } : null,
);
const context = computed(() => (useContext.value && routeContext.value && contextLabel.value ? routeContext.value : null));

function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item) => item.status === 'done' || item.role === 'user') : [];
  } catch {
    return [];
  }
}

function persist() {
  const done = messages.value.filter((item) => item.role === 'user' || item.status === 'done');
  sessionStorage.setItem(STORE_KEY, JSON.stringify(done.slice(-20)));
}

function scrollToEnd() {
  nextTick(() => {
    if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
  });
}

function isNearEnd() {
  const list = listEl.value;
  return !list || list.scrollHeight - list.scrollTop - list.clientHeight < 60;
}

let labelSeq = 0;
async function loadContextLabel() {
  const id = ++labelSeq;
  contextLabel.value = '';
  useContext.value = true;
  const target = routeContext.value;
  if (!target || !aiChat.open) return;
  try {
    const { lesson } = await api(lessonPath(target.course, target.lesson));
    if (id === labelSeq) contextLabel.value = `${lesson.course.title} › ${lesson.title}`;
  } catch {
    if (id === labelSeq) contextLabel.value = '';
  }
}

async function send(text = input.value) {
  const question = text.trim();
  if (!question || busy.value) return;
  input.value = '';
  const history = messages.value
    .filter((item) => item.role === 'user' || (item.status === 'done' && item.content))
    .slice(-8)
    .map((item) => ({ role: item.role, content: item.content }));
  messages.value.push({ role: 'user', content: question });
  messages.value.push({ role: 'assistant', content: '', sources: [], status: 'waiting', error: '' });
  const reply = messages.value[messages.value.length - 1];
  scrollToEnd();
  controller = new AbortController();
  const { signal } = controller;
  try {
    await streamAi(
      '/ai/ask',
      { question, history, course: context.value?.course, lesson: context.value?.lesson },
      {
        signal,
        onEvent(event) {
          const follow = isNearEnd();
          if (event.type === 'start') reply.sources = event.sources ?? [];
          else if (event.type === 'thinking') reply.status = 'thinking';
          else if (event.type === 'delta') {
            reply.status = 'streaming';
            reply.content += event.text;
          } else if (event.type === 'done') reply.status = 'done';
          else if (event.type === 'error') {
            reply.error = event.message;
            reply.status = 'error';
          }
          if (follow) scrollToEnd();
        },
      },
    );
    if (signal.aborted) reply.status = reply.content ? 'done' : 'error';
    else if (['waiting', 'thinking', 'streaming'].includes(reply.status)) reply.status = 'done';
  } catch (err) {
    reply.error = err.message;
    reply.status = 'error';
  }
  if (reply.status === 'error' && !reply.error) reply.error = '已停止';
  persist();
}

function stop() {
  controller?.abort();
}

function reset() {
  stop();
  messages.value = [];
  sessionStorage.removeItem(STORE_KEY);
}

function onNavigate() {
  if (window.innerWidth < 640) aiChat.open = false;
}

function toggle() {
  aiChat.open = !aiChat.open;
}

function onKeydown(event) {
  if (event.key === 'Escape' && aiChat.open) aiChat.open = false;
}

watch(
  () => aiChat.open,
  (open) => {
    if (!open) return;
    loadAiStatus(true);
    loadContextLabel();
    scrollToEnd();
    nextTick(() => inputEl.value?.focus());
  },
);
watch(() => route.fullPath, loadContextLabel);
watch(visible, (value) => {
  if (!value) aiChat.open = false;
});
onMounted(() => {
  loadAiStatus();
  window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  controller?.abort();
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <template v-if="visible">
    <button
      class="ai-ball"
      :class="{ open: aiChat.open }"
      type="button"
      :aria-label="aiChat.open ? '收起 AI 问答' : '打开 AI 问答'"
      :title="aiChat.open ? '收起' : '有问题？问 AI 助教'"
      @click="toggle"
    >
      <span v-if="aiChat.open">×</span>
      <span v-else>🤖</span>
    </button>
    <section v-show="aiChat.open" class="ai-chat" role="dialog" aria-label="AI 课程问答">
      <header class="ai-chat-head">
        <strong>🤖 AI 课程问答</strong>
        <span class="muted small">{{ quotaText() }}</span>
        <button v-if="messages.length" class="link-btn small" type="button" :disabled="busy" @click="reset">新对话</button>
        <button class="ai-close" type="button" aria-label="收起" @click="aiChat.open = false">×</button>
      </header>

      <div v-if="session.ready && !session.user" class="ai-chat-body ai-chat-login">
        <p>登录之后就能向 AI 助教提问。它会先在全站教程里找相关内容，再根据这些内容回答你。</p>
        <router-link class="btn btn-sm" :to="{ name: 'login', query: { redirect: route.fullPath } }" @click="aiChat.open = false">去登录</router-link>
      </div>
      <template v-else>
        <div ref="listEl" class="ai-chat-body">
          <div v-if="!messages.length" class="ask-empty">
            <p class="muted small">有什么不懂的尽管问！AI 助教会先在 8 关教程里找相关内容，再根据这些内容回答，并告诉你参考了哪些章节。概念、代码、报错都可以问，比如：</p>
            <button v-for="item in SUGGESTIONS" :key="item" class="ask-suggest" type="button" @click="send(item)">{{ item }}</button>
          </div>
          <template v-for="(item, i) in messages" :key="i">
            <div v-if="item.role === 'user'" class="ask-msg user">{{ item.content }}</div>
            <div v-else class="ask-msg bot">
              <div v-if="item.status === 'waiting'" class="ai-waiting">正在翻找相关教程</div>
              <div v-else-if="item.status === 'thinking' && !item.content" class="ai-waiting">AI 正在思考</div>
              <AiAnswer v-if="item.content" :text="item.content" :sources="item.sources" :streaming="item.status === 'streaming'" @navigate="onNavigate" />
              <p v-if="item.error" class="error-text small">{{ item.error }}</p>
              <div v-if="item.sources?.length && item.status !== 'waiting'" class="ask-sources">
                <span class="muted small">参考章节：</span>
                <router-link v-for="source in item.sources" :key="source.n" class="tag" :to="`/${source.course.slug}/${source.lesson.slug}`" @click="onNavigate">
                  [{{ source.n }}] 第 {{ source.course.level }} 关 · {{ source.lesson.title }}{{ source.heading ? ` › ${source.heading}` : '' }}
                </router-link>
              </div>
            </div>
          </template>
        </div>
        <form class="ai-chat-foot" @submit.prevent="send()">
          <div v-if="routeContext && contextLabel" class="ask-context">
            <label class="small"><input v-model="useContext" type="checkbox" /> 结合我正在看的章节：{{ contextLabel }}</label>
          </div>
          <textarea
            ref="inputEl"
            v-model="input"
            rows="2"
            maxlength="500"
            placeholder="想问点什么？（Ctrl+Enter 发送）"
            @keydown.enter.ctrl.prevent="send()"
            @keydown.enter.meta.prevent="send()"
          ></textarea>
          <div class="ai-foot-actions">
            <span class="muted small">AI 也会出错，以教程内容为准哦</span>
            <button v-if="busy" class="btn btn-danger btn-sm" type="button" @click="stop">停止</button>
            <button class="btn btn-sm" type="submit" :disabled="busy || !input.trim()">发送</button>
          </div>
        </form>
      </template>
    </section>
  </template>
</template>
