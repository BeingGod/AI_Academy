<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { renderAnswer } from '../ai.js';

const props = defineProps({
  text: { type: String, default: '' },
  sources: { type: Array, default: () => [] },
  streaming: { type: Boolean, default: false },
});
const emit = defineEmits(['navigate']);
const router = useRouter();
const html = computed(() => renderAnswer(props.text, props.sources));

function onClick(event) {
  const anchor = event.target.closest('a');
  if (!anchor || anchor.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const href = anchor.getAttribute('href');
  if (href && href.startsWith('/') && !href.startsWith('//')) {
    event.preventDefault();
    emit('navigate');
    router.push(href);
  }
}
</script>

<template>
  <div class="ai-answer" :class="{ streaming }" @click="onClick" v-html="html"></div>
</template>
