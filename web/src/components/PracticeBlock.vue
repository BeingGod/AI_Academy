<script setup>
import { reactive, watch } from 'vue';
import { api } from '../api.js';
import { refreshGame, session } from '../session.js';
import QuestionItem from './QuestionItem.vue';

const props = defineProps({
  course: { type: String, required: true },
  questions: { type: Array, required: true },
});

const answers = reactive({});
const results = reactive({});
const busy = reactive({});
const errors = reactive({});

watch(
  () => props.questions,
  () => {
    for (const key of Object.keys(answers)) delete answers[key];
    for (const key of Object.keys(results)) delete results[key];
    for (const key of Object.keys(errors)) delete errors[key];
  },
);

async function check(question) {
  errors[question.id] = '';
  busy[question.id] = true;
  try {
    const data = await api('/practice/check', {
      method: 'POST',
      body: { course: props.course, id: question.id, answer: answers[question.id] ?? [] },
    });
    results[question.id] = data;
    if (data.xpGained) refreshGame();
  } catch (err) {
    errors[question.id] = err.message;
  } finally {
    busy[question.id] = false;
  }
}

function retry(question) {
  delete results[question.id];
  answers[question.id] = [];
}
</script>

<template>
  <section v-if="questions.length" class="card practice">
    <h2 class="card-title">
      ✍️ 章末练习
      <span class="muted small" style="font-weight: 400">{{ session.user ? '每答对一题 +5 经验' : '登录后，答对题目能拿经验' }}</span>
    </h2>
    <div v-for="(question, i) in questions" :key="question.id">
      <QuestionItem v-model="answers[question.id]" :question="{ ...question, course }" :number="i + 1" :result="results[question.id]" />
      <div style="display: flex; gap: 10px; align-items: center; margin: -6px 0 10px">
        <template v-if="!results[question.id]">
          <button class="btn btn-sm" type="button" :disabled="busy[question.id] || !(answers[question.id] ?? []).length" @click="check(question)">提交答案</button>
          <span v-if="question.solved" class="success-text small">✓ 这道题你之前答对过</span>
        </template>
        <template v-else>
          <button v-if="!results[question.id].correct" class="btn btn-sm btn-plain" type="button" @click="retry(question)">再做一次</button>
          <span v-if="results[question.id].xpGained" class="tag tag-primary">+{{ results[question.id].xpGained }} 经验</span>
        </template>
        <span v-if="errors[question.id]" class="error-text small">{{ errors[question.id] }}</span>
      </div>
    </div>
  </section>
</template>
