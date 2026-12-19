<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { api } from '../api.js';
import { loadCourse } from '../catalog.js';
import { formatTime, setTitle } from '../format.js';
import { applyGameState, levelState } from '../session.js';
import StatusBlock from '../components/StatusBlock.vue';
import QuestionItem from '../components/QuestionItem.vue';
import BadgeDialog from '../components/BadgeDialog.vue';

const route = useRoute();
const course = ref(null);
const error = ref(null);
const attempt = ref(null);
const answers = ref([]);
const result = ref(null);
const busy = ref(false);
const actionError = ref('');
const retryAt = ref(null);
const showBadge = ref(false);

const isSkip = computed(() => route.query.kind === 'skip');
const answered = computed(() => answers.value.filter((item) => item.length).length);
const state = computed(() => (course.value ? levelState(course.value.slug) : null));
const resultMap = computed(() => (result.value ? result.value.results : []));
const levelQuizTo = computed(() => ({ name: 'quiz', params: { course: course.value.slug } }));
const blocked = computed(() => {
  if (!course.value) return null;
  if (isSkip.value) {
    if (course.value.level === 1) return { text: '第 1 关不用跳级，直接参加闯关测验就行。', to: levelQuizTo.value, label: '参加闯关测验' };
    if (state.value?.unlocked) return { text: '这一关已经解锁了，不需要跳级测验。', to: levelQuizTo.value, label: '参加闯关测验' };
    return null;
  }
  if (state.value && !state.value.unlocked) {
    const prev = course.value.prevLevel;
    return {
      text: `要先通过第 ${prev?.level} 关「${prev?.title}」，才能挑战这一关。如果你已经学过这些，可以参加跳级测验直接解锁。`,
      to: { ...levelQuizTo.value, query: { kind: 'skip' } },
      label: '参加跳级测验',
    };
  }
  return null;
});

async function load() {
  error.value = null;
  course.value = null;
  attempt.value = null;
  result.value = null;
  actionError.value = '';
  retryAt.value = null;
  try {
    course.value = await loadCourse(route.params.course);
    if (course.value.status !== 'open') throw Object.assign(new Error('这一关还在准备中，过段时间再来吧'), { status: 404 });
    setTitle(`${isSkip.value ? '跳级测验' : '闯关测验'} - 第 ${course.value.level} 关 ${course.value.title}`);
  } catch (err) {
    error.value = err;
    setTitle(err.status === 404 ? '找不到这一关' : '加载失败');
  }
}
watch(() => [route.params.course, route.query.kind], load, { immediate: true });

async function start() {
  busy.value = true;
  actionError.value = '';
  retryAt.value = null;
  try {
    const data = await api(`/courses/${encodeURIComponent(course.value.slug)}/quiz`, {
      method: 'POST',
      body: { kind: isSkip.value ? 'skip' : 'level' },
    });
    attempt.value = data.attempt;
    answers.value = data.attempt.questions.map(() => []);
    result.value = null;
    window.scrollTo({ top: 0 });
  } catch (err) {
    actionError.value = err.message;
    if (err.status === 429) retryAt.value = err.retryAt ?? null;
  } finally {
    busy.value = false;
  }
}

async function submit() {
  const missing = answers.value.length - answered.value;
  if (missing && !confirm(`还有 ${missing} 道题没做，确定要交卷吗？`)) return;
  busy.value = true;
  actionError.value = '';
  try {
    const data = await api(`/quiz-attempts/${attempt.value.id}/submit`, { method: 'POST', body: { answers: answers.value } });
    result.value = data;
    applyGameState(data.state);
    showBadge.value = data.newBadges.length > 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    actionError.value = err.message;
  } finally {
    busy.value = false;
  }
}

function leaveGuard() {
  if (attempt.value && !result.value) return confirm('测验还没交卷，现在离开的话，这次的作答就没了。确定要离开吗？');
  return true;
}
onBeforeRouteLeave(leaveGuard);
const beforeUnload = (event) => {
  if (attempt.value && !result.value) event.preventDefault();
};
window.addEventListener('beforeunload', beforeUnload);
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));
</script>

<template>
  <StatusBlock v-if="!course" :loading="!error" :error="error" :retry="load" />
  <div v-else style="max-width: 860px; margin: 0 auto">
    <div class="breadcrumb">
      <router-link to="/">学习地图</router-link> ›
      <router-link :to="`/${course.slug}`">第 {{ course.level }} 关 {{ course.title }}</router-link> › {{ isSkip ? '跳级测验' : '闯关测验' }}
    </div>

    <div v-if="!attempt" class="card">
      <h1 style="margin: 0 0 6px; font-size: 22px">{{ isSkip ? `⚡ 跳级测验：直接解锁第 ${course.level} 关` : `🏁 第 ${course.level} 关 · 闯关测验` }}</h1>
      <template v-if="blocked">
        <div class="lock-note">🔒 {{ blocked.text }}</div>
        <router-link class="btn btn-lg" :to="blocked.to">{{ blocked.label }}</router-link>
        <router-link class="btn btn-lg btn-gray" style="margin-left: 8px" :to="`/${course.slug}`">返回关卡</router-link>
      </template>
      <template v-else>
        <ul class="rules">
          <template v-if="isSkip">
            <li>题目会从{{ course.level === 2 ? '第 1 关' : `第 1 关到第 ${course.level - 1} 关` }}的闯关题库里随机抽 10 道。</li>
            <li>答对 90% 就算前面几关全部通关（对应的徽章也会发给你），并直接解锁这一关。</li>
          </template>
          <template v-else>
            <li>从这一关的题库里随机抽 {{ course.quiz.size }} 道题，答对 {{ course.quiz.pass }} 道就过。</li>
            <li v-if="course.challenge">测验过了之后，再完成编程挑战「{{ course.challenge.title }}」就能通关。</li>
            <li v-else>测验过了就直接通关，还能拿到徽章「{{ course.badge }}」。</li>
          </template>
          <li>开始后 60 分钟内交卷才算数；交卷后能看到每道题的解析。</li>
          <li>没通过的话要等 10 分钟才能再考，每次的题目都会重新抽。</li>
        </ul>
        <p v-if="!isSkip && state?.quizPassed" class="success-text small">这一关的测验你已经过了。想巩固一下的话可以再测一次，不影响通关状态。</p>
        <button class="btn btn-lg" type="button" :disabled="busy" @click="start">开始测验</button>
        <router-link class="btn btn-lg btn-gray" style="margin-left: 8px" :to="`/${course.slug}`">返回关卡</router-link>
        <p v-if="actionError" class="error-text" style="margin-bottom: 0">
          {{ actionError }}<template v-if="retryAt">（{{ formatTime(retryAt) }} 之后可以再试）</template>
        </p>
      </template>
    </div>

    <template v-else>
      <div v-if="result" class="card">
        <div class="result-head">
          <div class="score-big" :class="result.passed ? 'success-text' : 'error-text'">{{ result.score }}<small> / {{ result.total }}</small></div>
          <div style="flex: 1; min-width: 220px">
            <h2 style="margin: 0 0 4px; font-size: 20px">{{ result.passed ? '🎉 测验通过！' : '还差一点点，别灰心！' }}</h2>
            <div class="muted small">
              答对 {{ result.pass }} 道就能过
              <template v-if="result.xpGained"> · 获得 {{ result.xpGained }} 经验</template>
              <template v-if="!result.passed && result.retryAt"> · {{ formatTime(result.retryAt) }} 之后可以再考</template>
            </div>
            <div v-if="result.passed && !isSkip && course.challenge && !state?.challengePassed" class="small" style="margin-top: 6px">
              只差最后一步了：完成编程挑战「{{ course.challenge.title }}」就能通关。
            </div>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <router-link
              v-if="result.passed && !isSkip && course.challenge && !state?.challengePassed"
              class="btn"
              :to="{ name: 'challenge', params: { course: course.slug } }"
              >去编程挑战</router-link
            >
            <router-link v-else-if="result.passed && course.nextLevel && !isSkip" class="btn" :to="`/${course.nextLevel.slug}`">{{ course.nextLevel.status === 'open' ? '前往下一关' : '下一关即将开放' }}</router-link>
            <router-link class="btn btn-plain" :to="`/${course.slug}`">返回关卡</router-link>
          </div>
        </div>
      </div>
      <div class="card">
        <QuestionItem
          v-for="(question, i) in attempt.questions"
          :key="`${question.course}/${question.id}`"
          v-model="answers[i]"
          :question="question"
          :number="i + 1"
          :result="resultMap[i]"
          :disabled="Boolean(result)"
        />
      </div>
      <div v-if="!result" class="quiz-bar">
        <span class="muted">已经做了 {{ answered }} / {{ attempt.questions.length }} 题 · 答对 {{ attempt.pass }} 道就能过</span>
        <span v-if="actionError" class="error-text small">{{ actionError }}</span>
        <button class="btn" type="button" :disabled="busy" @click="submit">交卷</button>
      </div>
    </template>
    <BadgeDialog v-if="showBadge" :badges="result.newBadges" :xp="result.xpGained" :next="isSkip ? course : course.nextLevel" @close="showBadge = false" />
  </div>
</template>
