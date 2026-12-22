<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, lessonPath } from '../api.js';
import { loadCourse } from '../catalog.js';
import { aiState, loadAiStatus, openAiChat } from '../ai.js';
import { setTitle } from '../format.js';
import { isBookmarked, isCompleted, session, setBookmarked, setCompleted } from '../session.js';
import StatusBlock from '../components/StatusBlock.vue';
import PracticeBlock from '../components/PracticeBlock.vue';
import ExerciseBlock from '../components/ExerciseBlock.vue';

const route = useRoute();
const router = useRouter();
const course = ref(null);
const lesson = ref(null);
const error = ref(null);
const loading = ref(false);
const sidebarOpen = ref(false);
const busy = ref(false);
const actionError = ref('');

const courseSlug = computed(() => route.params.course);
const lessonSlug = computed(() => route.params.lesson);
const completed = computed(() => isCompleted(courseSlug.value, lessonSlug.value));
const bookmarked = computed(() => isBookmarked(courseSlug.value, lessonSlug.value));
const doneCount = computed(() => course.value?.lessons.filter((item) => isCompleted(course.value.slug, item.slug)).length ?? 0);

let seq = 0;
async function load() {
  const id = ++seq;
  loading.value = true;
  error.value = null;
  actionError.value = '';
  sidebarOpen.value = false;
  try {
    const [courseData, lessonData] = await Promise.all([
      loadCourse(courseSlug.value),
      api(lessonPath(courseSlug.value, lessonSlug.value)),
    ]);
    if (id !== seq) return;
    course.value = courseData;
    lesson.value = lessonData.lesson;
    setTitle(`${lessonData.lesson.title} - ${courseData.title}`);
  } catch (err) {
    if (id !== seq) return;
    error.value = err;
    lesson.value = null;
    setTitle(err.status === 404 ? '页面不存在' : '加载失败');
  } finally {
    if (id === seq) loading.value = false;
  }
}

watch(() => [courseSlug.value, lessonSlug.value], load, { immediate: true });
loadAiStatus();

function onContentClick(event) {
  const anchor = event.target.closest('a');
  if (!anchor || anchor.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const href = anchor.getAttribute('href');
  if (href && href.startsWith('/') && !href.startsWith('//')) {
    event.preventDefault();
    router.push(href);
  }
}

async function toggle(kind) {
  if (!session.user) {
    router.push({ name: 'login', query: { redirect: route.fullPath } });
    return;
  }
  busy.value = true;
  actionError.value = '';
  try {
    if (kind === 'done') await setCompleted(courseSlug.value, lessonSlug.value, !completed.value);
    else await setBookmarked(courseSlug.value, lessonSlug.value, !bookmarked.value);
  } catch (err) {
    actionError.value = err.status === 401 ? '登录状态过期了，请重新登录一下' : err.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <StatusBlock v-if="!lesson" :loading="loading" :error="error" :retry="load" />
  <div v-else class="lesson-layout">
    <aside class="sidebar" :class="{ open: sidebarOpen }">
      <div class="sidebar-head">
        <small>第 {{ course.level }} 关</small>
        <h2><router-link :to="`/${course.slug}`">{{ course.title }}</router-link></h2>
        <div v-if="session.user" class="muted small">已学 {{ doneCount }} / {{ course.lessons.length }}</div>
      </div>
      <ol>
        <li v-for="item in course.lessons" :key="item.slug">
          <router-link :to="`/${course.slug}/${item.slug}`" :class="{ current: item.slug === lesson.slug }">
            <span>{{ item.title }}</span>
            <span v-if="isCompleted(course.slug, item.slug)" class="done" title="已完成">✓</span>
          </router-link>
        </li>
      </ol>
      <router-link class="sidebar-boss" :to="`/${course.slug}`">🏁 关卡挑战</router-link>
    </aside>
    <div>
      <button class="btn btn-plain btn-sm sidebar-toggle" type="button" @click="sidebarOpen = !sidebarOpen">
        ☰ {{ sidebarOpen ? '收起目录' : '章节目录' }}
      </button>
      <article class="card article" :style="{ opacity: loading ? 0.6 : 1 }">
        <div class="breadcrumb">
          <router-link to="/">学习地图</router-link> › <router-link :to="`/${course.slug}`">第 {{ course.level }} 关 {{ course.title }}</router-link> ›
          {{ lesson.title }}
        </div>
        <div v-html="lesson.html" @click="onContentClick"></div>
        <div class="lesson-actions">
          <button class="btn" :class="{ 'btn-plain': !completed }" type="button" :disabled="busy" @click="toggle('done')">
            {{ completed ? '✓ 已学完' : '这章我学完了（+10 经验）' }}
          </button>
          <button class="btn btn-plain" :class="{ active: bookmarked }" type="button" :disabled="busy" @click="toggle('bookmark')">
            {{ bookmarked ? '★ 已收藏' : '☆ 收藏' }}
          </button>
          <button v-if="aiState.enabled" class="btn btn-ai" type="button" @click="openAiChat">🤖 有疑问？问 AI</button>
          <span v-if="!session.user && session.ready" class="muted" style="font-size: 13px">登录后就能记住你学到哪儿了</span>
          <span v-if="actionError" class="error-text" style="font-size: 13px">{{ actionError }}</span>
        </div>
      </article>
      <PracticeBlock :course="course.slug" :questions="lesson.practice ?? []" />
      <ExerciseBlock :course="course.slug" :exercises="lesson.exercises ?? []" />
      <nav class="pager">
        <router-link v-if="lesson.prev" :to="`/${course.slug}/${lesson.prev.slug}`" class="prev">
          <small>« 上一节</small>{{ lesson.prev.title }}
        </router-link>
        <router-link v-if="lesson.next" :to="`/${course.slug}/${lesson.next.slug}`" class="next">
          <small>下一节 »</small>{{ lesson.next.title }}
        </router-link>
        <router-link v-else :to="`/${course.slug}`" class="next boss">
          <small>这一关的章节都读完了 »</small>🏁 去闯关
        </router-link>
      </nav>
    </div>
  </div>
</template>
