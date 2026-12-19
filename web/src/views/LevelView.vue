<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { loadCourse } from '../catalog.js';
import { formatTime, setTitle } from '../format.js';
import { isCompleted, levelState, session } from '../session.js';
import StatusBlock from '../components/StatusBlock.vue';

const route = useRoute();
const course = ref(null);
const error = ref(null);

async function load() {
  error.value = null;
  course.value = null;
  try {
    course.value = await loadCourse(route.params.course);
    setTitle(`第 ${course.value.level} 关 ${course.value.title}`);
  } catch (err) {
    error.value = err.status === 404 ? { status: 404, message: '关卡不存在' } : err;
    setTitle(err.status === 404 ? '关卡不存在' : '加载失败');
  }
}
watch(() => route.params.course, (value) => value && load(), { immediate: true });

const state = computed(() => (course.value ? levelState(course.value.slug) : null));
const doneCount = computed(() => course.value?.lessons.filter((lesson) => isCompleted(course.value.slug, lesson.slug)).length ?? 0);
const nextLesson = computed(() => course.value?.lessons.find((lesson) => !isCompleted(course.value.slug, lesson.slug)) ?? course.value?.lessons[0]);
const locked = computed(() => Boolean(state.value && !state.value.unlocked));
const cooldown = computed(() => (state.value?.quizCooldownUntil && state.value.quizCooldownUntil > Date.now() ? state.value.quizCooldownUntil : null));
const loginTo = computed(() => ({ name: 'login', query: { redirect: route.fullPath } }));
</script>

<template>
  <StatusBlock v-if="!course" :loading="!error" :error="error" :retry="load" />
  <template v-else>
    <div class="breadcrumb"><router-link to="/">学习地图</router-link> › {{ course.stage }} › 第 {{ course.level }} 关</div>
    <div class="card level-hero">
      <div class="level-icon" :style="{ background: course.color }">{{ course.icon }}</div>
      <div style="flex: 1; min-width: 0">
        <div class="level-top">
          <span class="level-no">{{ course.stage }} · 第 {{ course.level }} 关</span>
          <span v-if="course.status === 'soon'" class="tag">即将开放</span>
          <span v-else-if="state?.passed" class="tag tag-success">{{ state.passedVia === 'skip' ? '已跳级通过' : '已通关' }}</span>
          <span v-else-if="locked" class="tag">未解锁 · 可先阅读</span>
          <span v-else-if="state" class="tag tag-primary">进行中</span>
        </div>
        <h1>{{ course.title }}</h1>
        <p>{{ course.summary }}</p>
        <div v-if="course.status === 'open'" class="level-meta">
          <span>{{ course.lessons.length }} 章</span>·<span>{{ course.practiceCount }} 道章末练习</span>·
          <span>闯关测验 {{ course.quiz.size }} 题</span>
          <template v-if="course.challenge">·<span>编程挑战</span></template>
          ·<span class="tag tag-gold">🏅 {{ course.badge }}</span>
        </div>
      </div>
    </div>

    <div v-if="course.status === 'soon'" class="card" style="margin-top: 10px">
      <h2 class="card-title">本关将会学习</h2>
      <ul>
        <li v-for="item in course.outline" :key="item">{{ item }}</li>
      </ul>
      <p class="muted small">这一关的内容正在编写中，敬请期待。先把前面的关卡打通吧！</p>
    </div>

    <div v-else class="level-grid">
      <div class="card">
        <h2 class="card-title">
          章节
          <span v-if="session.user" class="muted small" style="font-weight: 400">已学 {{ doneCount }} / {{ course.lessons.length }}</span>
        </h2>
        <ol class="chapter-list">
          <li v-for="(lesson, i) in course.lessons" :key="lesson.slug" :class="{ done: isCompleted(course.slug, lesson.slug) }">
            <router-link :to="`/${course.slug}/${lesson.slug}`">
              <span class="idx">{{ isCompleted(course.slug, lesson.slug) ? '✓' : i + 1 }}</span>
              <span class="grow">{{ lesson.title }}</span>
              <span class="muted small">阅读 ›</span>
            </router-link>
          </li>
        </ol>
        <div style="margin-top: 12px">
          <router-link v-if="nextLesson" class="btn" :to="`/${course.slug}/${nextLesson.slug}`">
            {{ doneCount ? '继续学习：' + nextLesson.title : '开始学习' }}
          </router-link>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">🏁 关卡挑战</h2>
        <template v-if="locked">
          <div class="lock-note">
            🔒 通过第 {{ course.prevLevel?.level }} 关「{{ course.prevLevel?.title }}」后解锁本关挑战。章节内容可以先自由阅读。
          </div>
          <div class="checkpoint-step">
            <div class="step-icon">⚡</div>
            <div>
              <h3>跳级测验</h3>
              <p>已经有基础？从前面各关的题库随机抽题，答对 90% 即视为前面各关全部通关，直接解锁本关。</p>
              <router-link class="btn btn-sm btn-plain" :to="{ name: 'quiz', params: { course: course.slug }, query: { kind: 'skip' } }">参加跳级测验</router-link>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="checkpoint-step">
            <div class="step-icon" :class="{ ok: state?.quizPassed }">{{ state?.quizPassed ? '✓' : '①' }}</div>
            <div style="flex: 1">
              <h3>闯关测验</h3>
              <p>随机抽 {{ course.quiz.size }} 题，答对 {{ course.quiz.pass }} 题过关；未通过需等 10 分钟再考。</p>
              <p v-if="state?.quizBest !== null && state?.quizBest !== undefined">最好成绩 {{ state.quizBest }} / {{ course.quiz.size }}</p>
              <p v-if="cooldown" class="error-text">冷却中，{{ formatTime(cooldown) }} 后可再次挑战</p>
              <router-link v-if="!session.user" class="btn btn-sm" :to="loginTo">登录后挑战</router-link>
              <router-link v-else class="btn btn-sm" :class="{ 'btn-plain': state?.quizPassed }" :to="{ name: 'quiz', params: { course: course.slug } }">
                {{ state?.quizPassed ? '再测一次' : '开始测验' }}
              </router-link>
            </div>
          </div>
          <div v-if="course.challenge" class="checkpoint-step">
            <div class="step-icon" :class="{ ok: state?.challengePassed }">{{ state?.challengePassed ? '✓' : '②' }}</div>
            <div style="flex: 1">
              <h3>编程挑战：{{ course.challenge.title }}</h3>
              <p>在浏览器里写代码，通过全部测试用例即完成。</p>
              <router-link class="btn btn-sm" :class="{ 'btn-plain': state?.challengePassed }" :to="{ name: 'challenge', params: { course: course.slug } }">
                {{ state?.challengePassed ? '查看我的代码' : '去挑战' }}
              </router-link>
            </div>
          </div>
        </template>
        <div class="reward">
          <span class="badge-medal" :class="{ locked: !state?.passed }">{{ course.level }}</span>
          <div>
            <div>通关奖励：徽章「<b>{{ course.badge }}</b>」+ 100 经验</div>
            <div v-if="state?.passed" class="success-text small">已获得 · {{ formatTime(state.passedAt) }}</div>
            <div v-else class="muted small">{{ course.challenge ? '测验和编程挑战都通过即可通关' : '测验通过即可通关' }}</div>
          </div>
        </div>
      </div>
    </div>

    <nav class="level-pager">
      <router-link v-if="course.prevLevel" class="btn btn-gray" :to="`/${course.prevLevel.slug}`">« 第 {{ course.prevLevel.level }} 关 {{ course.prevLevel.title }}</router-link>
      <span v-else></span>
      <router-link v-if="course.nextLevel" class="btn btn-gray" :to="`/${course.nextLevel.slug}`">第 {{ course.nextLevel.level }} 关 {{ course.nextLevel.title }} »</router-link>
    </nav>
  </template>
</template>
