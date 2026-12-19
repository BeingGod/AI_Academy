<script setup>
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { setTitle } from '../format.js';

const route = useRoute();
const router = useRouter();
const input = ref('');
const results = ref(null);
const error = ref('');
const loading = ref(false);

let seq = 0;
async function load(q) {
  const id = ++seq;
  results.value = null;
  error.value = '';
  if (!q) return;
  loading.value = true;
  try {
    const data = await api(`/search?q=${encodeURIComponent(q)}`);
    if (id === seq) results.value = data.results;
  } catch (err) {
    if (id === seq) error.value = err.message;
  } finally {
    if (id === seq) loading.value = false;
  }
}

watch(
  () => route.query.q,
  (value) => {
    const q = String(value ?? '').trim();
    input.value = q;
    setTitle(q ? `搜索：${q}` : '搜索');
    load(q);
  },
  { immediate: true },
);

function submit() {
  const q = input.value.trim();
  if (q) router.push({ name: 'search', query: { q } });
}
</script>

<template>
  <div class="card">
    <form class="search-form" @submit.prevent="submit">
      <input v-model="input" class="input" type="search" maxlength="50" placeholder="想找什么？比如：列表、DataFrame、梯度下降" />
      <button class="btn" type="submit">搜索</button>
    </form>
    <div v-if="loading" class="muted">正在搜索…</div>
    <div v-else-if="error" class="error-text">{{ error }}</div>
    <template v-else-if="results">
      <div v-if="results.length" class="muted" style="font-size: 14px">和「{{ route.query.q }}」相关的内容，一共找到 {{ results.length }} 条</div>
      <div v-for="item in results" :key="`${item.course.slug}/${item.lesson.slug}`" class="search-result">
        <h3>
          <router-link :to="`/${item.course.slug}/${item.lesson.slug}`">{{ item.lesson.title }}</router-link>
          <span class="tag" style="margin-left: 8px">{{ item.course.title }}</span>
        </h3>
        <p v-html="item.snippet"></p>
      </div>
      <p v-if="!results.length" class="muted">没找到相关内容。换个说法，或者用短一点的关键词试试？</p>
    </template>
    <p v-else class="muted">在上面输入你想找的内容，比如一个概念或者函数名。</p>
  </div>
</template>
