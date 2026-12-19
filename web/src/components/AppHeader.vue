<script setup>
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { aiState, loadAiStatus } from '../ai.js';
import { loadCatalog } from '../catalog.js';
import { ensureSession, loadRegistration, logout, session } from '../session.js';

const route = useRoute();
const router = useRouter();
const keyword = ref('');
const menuOpen = ref(false);

onMounted(() => {
  loadCatalog().catch(() => {});
  ensureSession();
  loadRegistration();
  loadAiStatus();
});

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
    if (route.name === 'search') keyword.value = String(route.query.q ?? '');
  },
  { immediate: true },
);

function search() {
  const q = keyword.value.trim();
  if (q) router.push({ name: 'search', query: { q } });
}

async function doLogout() {
  await logout().catch(() => {});
  if (route.meta.requiresAuth || route.meta.requiresAdmin) router.push({ name: 'home' });
}
</script>

<template>
  <header class="site-header">
    <div class="container">
      <button class="menu-toggle" type="button" aria-label="菜单" @click="menuOpen = !menuOpen">☰</button>
      <router-link to="/" class="logo">
        <img src="/favicon.svg" alt="" />
        <span>智学 AI</span>
      </router-link>
      <nav class="nav" :class="{ open: menuOpen }">
        <router-link to="/" exact-active-class="router-link-active" active-class="">学习地图</router-link>
        <router-link v-if="aiState.enabled" to="/ask">AI 问答</router-link>
        <router-link v-if="session.user" to="/me">我的学习</router-link>
        <router-link v-if="session.user?.role === 'admin'" to="/admin">管理后台</router-link>
      </nav>
      <form class="header-search" role="search" @submit.prevent="search">
        <input v-model="keyword" type="search" placeholder="搜索章节，如 列表、DataFrame" maxlength="50" aria-label="搜索教程" />
        <button class="btn btn-sm" type="submit">搜索</button>
      </form>
      <div class="user-area">
        <template v-if="session.user">
          <router-link to="/me" class="user-chip" :title="session.game?.title">
            <span v-if="session.game" class="lv-tag">Lv{{ session.game.rank.lv }}</span>
            <span class="name">{{ session.user.displayName }}</span>
          </router-link>
          <a href="#" @click.prevent="doLogout">退出</a>
        </template>
        <template v-else-if="session.ready">
          <router-link :to="{ name: 'login', query: { redirect: route.fullPath } }">登录</router-link>
          <router-link
            v-if="session.registration?.enabled"
            class="btn btn-sm"
            :to="{ name: 'register', query: { redirect: route.fullPath } }"
            >注册</router-link
          >
        </template>
      </div>
    </div>
  </header>
</template>
