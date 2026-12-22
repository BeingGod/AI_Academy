<script setup>
import { defineAsyncComponent, ref, watch } from 'vue';
import { session } from '../session.js';

const ExerciseItem = defineAsyncComponent(() => import('./ExerciseItem.vue'));

const props = defineProps({
  course: { type: String, required: true },
  exercises: { type: Array, required: true },
});

const DIFFICULTY = {
  easy: { text: '简单', cls: 'tag-success' },
  medium: { text: '中等', cls: 'tag-warning' },
  hard: { text: '较难', cls: 'tag-danger' },
};
const openId = ref(null);
const passed = ref(new Set());

watch(
  () => props.exercises,
  (list) => {
    openId.value = null;
    passed.value = new Set(list.filter((item) => item.passed).map((item) => item.id));
  },
  { immediate: true },
);

function markPassed(id) {
  passed.value = new Set([...passed.value, id]);
}
</script>

<template>
  <section v-if="exercises.length" class="card exercises">
    <h2 class="card-title">
      💻 编程练习
      <span class="muted small" style="font-weight: 400">{{ session.user ? '每通过一题 +10 经验' : '登录后，通过题目能拿经验' }}</span>
    </h2>
    <div v-for="(exercise, i) in exercises" :key="`${course}/${exercise.id}`" class="exercise">
      <button class="exercise-head" type="button" :aria-expanded="openId === exercise.id" @click="openId = openId === exercise.id ? null : exercise.id">
        <span class="q-no">{{ i + 1 }}.</span>
        <b>{{ exercise.title }}</b>
        <span class="tag" :class="DIFFICULTY[exercise.difficulty].cls">{{ DIFFICULTY[exercise.difficulty].text }}</span>
        <span v-if="passed.has(exercise.id)" class="success-text small">✓ 已通过</span>
        <span class="exercise-toggle">{{ openId === exercise.id ? '收起' : '开始做' }}</span>
      </button>
      <ExerciseItem v-if="openId === exercise.id" :course="course" :exercise="exercise" @passed="markPassed" />
    </div>
  </section>
</template>
