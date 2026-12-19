<script setup>
defineProps({
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
  retry: { type: Function, default: null },
});
</script>

<template>
  <div class="status-block">
    <div v-if="loading">正在加载，稍等一下…</div>
    <template v-else-if="error">
      <div class="error-text">{{ error.message || '加载失败了，请稍后再试' }}</div>
      <button v-if="retry && error.status !== 404" class="btn btn-plain" type="button" @click="retry()">再试一次</button>
      <div v-if="error.status === 404"><router-link to="/">返回首页</router-link></div>
    </template>
    <slot v-else />
  </div>
</template>
