<script setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ensureSession, loadRegistration, login, session } from '../session.js';

const route = useRoute();
const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

function target() {
  const redirect = String(route.query.redirect ?? '');
  return redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/login') ? redirect : '/';
}

onMounted(async () => {
  loadRegistration();
  await ensureSession();
  if (session.user) router.replace(target());
});

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    await login(username.value.trim(), password.value);
    router.replace(target());
  } catch (err) {
    error.value = err.message;
    password.value = '';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="card narrow">
    <h1>登录</h1>
    <form @submit.prevent="submit">
      <label class="field">
        <span>用户名</span>
        <input v-model="username" class="input" autocomplete="username" required maxlength="64" />
      </label>
      <label class="field">
        <span>密码</span>
        <input v-model="password" class="input" type="password" autocomplete="current-password" required maxlength="128" />
      </label>
      <p v-if="error" class="error-text">{{ error }}</p>
      <button class="btn" type="submit" :disabled="busy" style="width: 100%; justify-content: center">
        {{ busy ? '正在登录…' : '登录' }}
      </button>
    </form>
    <p v-if="session.registration?.enabled" style="font-size: 14px; margin-bottom: 0; text-align: center">
      还没有账号？<router-link :to="{ name: 'register', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">立即注册</router-link>
    </p>
    <p class="muted" style="font-size: 13px; margin-bottom: 0">不登录也能看全部教程、在线运行代码；登录之后，你的学习进度、收藏和闯关记录都会帮你存下来。</p>
  </div>
</template>
