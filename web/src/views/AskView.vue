<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, lessonPath } from '../api.js';
import { aiState, loadAiStatus, quotaText, streamAi } from '../ai.js';
import { ensureSession, session } from '../session.js';
import AiAnswer from '../components/AiAnswer.vue';

const STORE_KEY = 'academy:ask';
const SUGGESTIONS = ['列表和元组有什么区别？', '什么是过拟合，怎么避免？', 'DataFrame 怎么筛选行？', 'RAG 是怎么工作的？'];

const route = useRoute();
const router = useRouter();
const messages = ref(restore());
const input = ref('');
const context = ref(null);
const listEl = ref(null);
let controller = null;

const busy = computed(() => messages.value.some((item) => ['waiting', 'thinking', 'streaming'].includes(item.status)));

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

async function loadContext() {
  const { course, lesson } = route.query;
  context.value = null;
  if (typeof course !== 'string' || typeof lesson !== 'string') return;
  try {
    const { lesson: data } = await api(lessonPath(course, lesson));
    context.value = { course, lesson, label: `${data.course.title} › ${data.title}` };
  } catch {
    context.value = null;
  }
}

function clearContext() {
  router.replace({ name: 'ask' });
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
          if (event.type === 'start') reply.sources = event.sources ?? [];
          else if (event.type === 'thinking') reply.status = 'thinking';
          else if (event.type === 'delta') {
            reply.status = 'streaming';
            reply.content += event.text;
            scrollToEnd();
          } else if (event.type === 'done') reply.status = 'done';
          else if (event.type === 'error') {
            reply.error = event.message;
            reply.status = 'error';
          }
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
  scrollToEnd();
}

function stop() {
  controller?.abort();
}

function reset() {
  stop();
  messages.value = [];
  sessionStorage.removeItem(STORE_KEY);
}

watch(() => [route.query.course, route.query.lesson], loadContext, { immediate: true });
onMounted(() => {
  ensureSession();
  loadAiStatus(true);
  scrollToEnd();
});
onBeforeUnmount(() => {
  controller?.abort();
  persist();
});
</script>

<template>
  <div class="card ask-page">
    <div class="ask-head">
      <h1>🤖 AI 课程问答</h1>
      <span class="muted small">{{ quotaText() }}</span>
      <button v-if="messages.length" class="btn btn-gray btn-sm" type="button" :disabled="busy" @click="reset">新对话</button>
    </div>
    <p class="muted small ask-intro">AI 助教会先在全站 8 关的教程里查找相关内容，再据此回答，并标出参考章节。回答仅供参考，请以教程为准。</p>

    <div v-if="aiState.ready && !aiState.enabled" class="status-block">AI 助教暂未开放。</div>
    <div v-else-if="session.ready && !session.user" class="status-block">
      <p>登录后即可向 AI 助教提问。</p>
      <router-link class="btn" :to="{ name: 'login', query: { redirect: route.fullPath } }">去登录</router-link>
    </div>
    <template v-else>
      <div ref="listEl" class="ask-list">
        <div v-if="!messages.length" class="ask-empty">
          <p class="muted">可以问教程里的概念、代码或报错，例如：</p>
          <button v-for="item in SUGGESTIONS" :key="item" class="ask-suggest" type="button" @click="send(item)">{{ item }}</button>
        </div>
        <template v-for="(item, i) in messages" :key="i">
          <div v-if="item.role === 'user'" class="ask-msg user">{{ item.content }}</div>
          <div v-else class="ask-msg bot">
            <div v-if="item.status === 'waiting'" class="ai-waiting">正在查找相关教程…</div>
            <div v-else-if="item.status === 'thinking' && !item.content" class="ai-waiting">AI 正在思考…</div>
            <AiAnswer v-if="item.content" :text="item.content" :sources="item.sources" :streaming="item.status === 'streaming'" />
            <p v-if="item.error" class="error-text small">{{ item.error }}</p>
            <div v-if="item.sources?.length && item.status !== 'waiting'" class="ask-sources">
              <span class="muted small">参考章节：</span>
              <router-link v-for="source in item.sources" :key="source.n" class="tag" :to="`/${source.course.slug}/${source.lesson.slug}`">
                [{{ source.n }}] 第 {{ source.course.level }} 关 · {{ source.lesson.title }}<template v-if="source.heading"> › {{ source.heading }}</template>
              </router-link>
            </div>
          </div>
        </template>
      </div>
      <form class="ask-form" @submit.prevent="send()">
        <div v-if="context" class="ask-context">
          <span class="tag tag-primary">正在学：{{ context.label }}</span>
          <button class="link-btn small" type="button" @click="clearContext">不限定章节</button>
        </div>
        <textarea
          v-model="input"
          class="input"
          rows="3"
          maxlength="500"
          placeholder="输入你的问题（Ctrl+Enter 发送）"
          @keydown.enter.ctrl.prevent="send()"
          @keydown.enter.meta.prevent="send()"
        ></textarea>
        <div class="ask-actions">
          <span class="muted small">{{ input.length }}/500</span>
          <button v-if="busy" class="btn btn-danger" type="button" @click="stop">停止</button>
          <button class="btn" type="submit" :disabled="busy || !input.trim()">发送</button>
        </div>
      </form>
    </template>
  </div>
</template>
