<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { loadCourse } from '../catalog.js';
import { badgeSrc, formatTime, setTitle } from '../format.js';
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
    error.value = err.status === 404 ? { status: 404, message: '找不到这一关' } : err;
    setTitle(err.status === 404 ? '找不到这一关' : '加载失败');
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
          <span v-else-if="locked" class="tag">未解锁 · 教程可以先看</span>
          <span v-else-if="state" class="tag tag-primary">进行中</span>
        </div>
        <h1>{{ course.title }}</h1>
        <p>{{ course.summary }}</p>
        <div v-if="course.status === 'open'" class="level-meta">
          <span>{{ course.lessons.length }} 章</span>·<span>{{ course.practiceCount }} 道章末练习</span>·
          <template v-if="course.exerciseCount"><span>{{ course.exerciseCount }} 道编程练习</span>·</template>
          <span>闯关测验 {{ course.quiz.size }} 题</span>
          <template v-if="course.challenge">·<span>编程挑战</span></template>
          ·<span class="tag tag-gold"><img class="tag-badge" :src="badgeSrc(course.slug)" alt="" />{{ course.badge }}</span>
        </div>
      </div>
    </div>

    <div v-if="course.status === 'soon'" class="card" style="margin-top: 10px">
      <h2 class="card-title">这一关你会学到</h2>
      <ul>
        <li v-for="item in course.outline" :key="item">{{ item }}</li>
      </ul>
      <p class="muted small">这一关的内容还在写，过段时间再来看看吧。先把前面的关卡打通！</p>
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
            🔒 先通过第 {{ course.prevLevel?.level }} 关「{{ course.prevLevel?.title }}」后，才能挑战这一关。不过教程随时都能看，不用等解锁。
          </div>
          <div class="checkpoint-step">
            <div class="step-icon">⚡</div>
            <div>
              <h3>跳级测验</h3>
              <p>已经学过这些内容？跳级测验会从前面几关的题库里随机出题，答对 90% 就算前面几关全部通关，直接解锁这一关。</p>
              <router-link class="btn btn-sm btn-plain" :to="{ name: 'quiz', params: { course: course.slug }, query: { kind: 'skip' } }">参加跳级测验</router-link>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="checkpoint-step">
            <div class="step-icon" :class="{ ok: state?.quizPassed }">{{ state?.quizPassed ? '✓' : '①' }}</div>
            <div style="flex: 1">
              <h3>闯关测验</h3>
              <p>从题库里随机出 {{ course.quiz.size }} 道题，答对 {{ course.quiz.pass }} 道就过关。没过的话，要等 10 分钟才能再考。</p>
              <p v-if="state?.quizBest !== null && state?.quizBest !== undefined">你的最好成绩：{{ state.quizBest }} / {{ course.quiz.size }}</p>
              <p v-if="cooldown" class="error-text">先休息一下，{{ formatTime(cooldown) }} 之后可以再考</p>
              <router-link v-if="!session.user" class="btn btn-sm" :to="loginTo">登录后来挑战</router-link>
              <router-link v-else class="btn btn-sm" :class="{ 'btn-plain': state?.quizPassed }" :to="{ name: 'quiz', params: { course: course.slug } }">
                {{ state?.quizPassed ? '再测一次' : '开始测验' }}
              </router-link>
            </div>
          </div>
          <div v-if="course.challenge" class="checkpoint-step">
            <div class="step-icon" :class="{ ok: state?.challengePassed }">{{ state?.challengePassed ? '✓' : '②' }}</div>
            <div style="flex: 1">
              <h3>编程挑战：{{ course.challenge.title }}</h3>
              <p>直接在浏览器里写代码，跑通全部测试用例就算完成。</p>
              <router-link class="btn btn-sm" :class="{ 'btn-plain': state?.challengePassed }" :to="{ name: 'challenge', params: { course: course.slug } }">
                {{ state?.challengePassed ? '查看我的代码' : '去挑战' }}
              </router-link>
            </div>
          </div>
        </template>
        <div class="reward">
          <img class="badge-img" :class="{ locked: !state?.passed }" :src="badgeSrc(course.slug)" :alt="course.badge" />
          <div>
            <div>通关能拿到：徽章「<b>{{ course.badge }}</b>」和 100 经验</div>
            <div v-if="state?.passed" class="success-text small">{{ formatTime(state.passedAt) }} 已拿到</div>
            <div v-else class="muted small">{{ course.challenge ? '测验和编程挑战都过了，就算通关' : '测验过了就算通关' }}</div>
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
