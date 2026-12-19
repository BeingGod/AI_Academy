<script setup>
const props = defineProps({
  question: { type: Object, required: true },
  number: { type: [Number, String], default: null },
  modelValue: { type: Array, default: () => [] },
  result: { type: Object, default: null },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue']);
const LETTERS = 'ABCDEF';

function toggle(index) {
  if (props.disabled) return;
  if (props.question.type === 'multi') {
    const next = props.modelValue.includes(index) ? props.modelValue.filter((i) => i !== index) : [...props.modelValue, index];
    emit('update:modelValue', next.sort((a, b) => a - b));
  } else {
    emit('update:modelValue', [index]);
  }
}

function optionClass(index) {
  const selected = props.modelValue.includes(index);
  if (!props.result) return { selected, disabled: props.disabled };
  const right = props.result.answer.includes(index);
  return { right, wrong: selected && !right, disabled: true };
}
</script>

<template>
  <div class="quiz-q">
    <div class="q-head">
      <span v-if="number !== null" class="q-no">{{ number }}.</span>
      <div style="flex: 1; min-width: 0">
        <div class="q-body" v-html="question.questionHtml"></div>
        <div v-if="question.type === 'multi'" class="muted small">（多选题，选出所有正确答案）</div>
        <div class="options" role="group">
          <label v-for="(option, i) in question.options" :key="i" class="option" :class="optionClass(i)">
            <input
              :type="question.type === 'multi' ? 'checkbox' : 'radio'"
              :name="`q-${question.course}-${question.id}`"
              :checked="modelValue.includes(i)"
              :disabled="disabled || Boolean(result)"
              @change="toggle(i)"
            />
            <span class="letter">{{ LETTERS[i] }}.</span>
            <span class="option-text" v-html="option"></span>
            <span v-if="result && result.answer.includes(i)" class="success-text small">正确答案</span>
          </label>
        </div>
        <div v-if="result" class="feedback" :class="result.correct ? 'ok' : 'bad'">
          <b :class="result.correct ? 'success-text' : 'error-text'">{{ result.correct ? '✓ 回答正确' : '✗ 回答错误' }}</b>
          <div v-if="result.explanationHtml" v-html="result.explanationHtml"></div>
        </div>
      </div>
    </div>
  </div>
</template>
