<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AiChatWidget from './components/AiChatWidget.vue';
import AppHeader from './components/AppHeader.vue';

const route = useRoute();
const fullWidth = computed(() => Boolean(route.meta.fullWidth));
</script>

<template>
  <AppHeader />
  <router-view v-if="fullWidth" />
  <template v-else>
    <main class="page">
      <div class="container">
        <router-view />
      </div>
    </main>
    <footer class="site-footer">
      <div class="container">智学 AI · 从 Python 到 AI，一关一关往上走 · 课程作业演示站点</div>
    </footer>
  </template>
  <AiChatWidget />
</template>
