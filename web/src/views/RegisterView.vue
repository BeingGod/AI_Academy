<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ensureSession, loadRegistration, register, sendRegisterCode, session } from '../session.js';

const route = useRoute();
const router = useRouter();
const form = reactive({ username: '', displayName: '', email: '', code: '', password: '', confirm: '', website: '' });
const error = ref('');
const notice = ref('');
const busy = ref(false);
const sending = ref(false);
const countdown = ref(0);
let timer = null;

const USERNAME_RE = /^[A-Za-z0-9_]{3,32}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const emailValid = computed(() => EMAIL_RE.test(form.email.trim()));
const hints = computed(() => ({
  username: form.username && !USERNAME_RE.test(form.username) ? '3–32 位字母、数字或下划线' : '',
  email: form.email && !emailValid.value ? '邮箱格式不正确' : '',
  password: form.password && form.password.length < 8 ? '至少 8 个字符' : '',
  confirm: form.confirm && form.confirm !== form.password ? '两次输入的密码不一致' : '',
}));

function target() {
  const redirect = String(route.query.redirect ?? '');
  return redirect.startsWith('/') && !redirect.startsWith('//') && !/^\/(login|register)/.test(redirect) ? redirect : '/';
}

function startCountdown(seconds) {
  clearInterval(timer);
  countdown.value = seconds;
  timer = setInterval(() => {
    countdown.value -= 1;
    if (countdown.value <= 0) clearInterval(timer);
  }, 1000);
}

async function sendCode() {
  error.value = '';
  notice.value = '';
  if (!emailValid.value) {
    error.value = '请先填写正确的邮箱地址';
    return;
  }
  sending.value = true;
  try {
    const data = await sendRegisterCode(form.email.trim(), form.website);
    notice.value = data.message;
    startCountdown(data.cooldown ?? 60);
  } catch (err) {
    error.value = err.message;
    const wait = Number(err.message.match(/请 (\d+) 秒后/)?.[1]);
    if (wait) startCountdown(wait);
  } finally {
    sending.value = false;
  }
}

async function submit() {
  error.value = '';
  if (Object.values(hints.value).some(Boolean)) {
    error.value = '请先修正表单中标红的内容';
    return;
  }
  busy.value = true;
  try {
    await register({
      username: form.username.trim(),
      displayName: form.displayName.trim(),
      email: form.email.trim(),
      code: form.code.trim(),
      password: form.password,
      website: form.website,
    });
    router.replace(target());
  } catch (err) {
    error.value = err.message;
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  loadRegistration();
  await ensureSession();
  if (session.user) router.replace(target());
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <div class="card narrow">
    <h1>注册账号</h1>
    <p v-if="!session.registration" class="muted">加载中…</p>
    <template v-else-if="!session.registration.enabled">
      <p>注册暂未开放，请联系管理员创建账号。</p>
      <router-link to="/login">返回登录</router-link>
    </template>
    <form v-else novalidate @submit.prevent="submit">
      <label class="field">
        <span>用户名（登录用）</span>
        <input v-model="form.username" class="input" autocomplete="username" maxlength="32" required />
        <small v-if="hints.username" class="error-text">{{ hints.username }}</small>
      </label>
      <label class="field">
        <span>显示名称（可选）</span>
        <input v-model="form.displayName" class="input" maxlength="32" placeholder="默认同用户名" />
      </label>
      <label class="field">
        <span>邮箱</span>
        <input v-model="form.email" class="input" type="email" autocomplete="email" maxlength="254" required />
        <small v-if="hints.email" class="error-text">{{ hints.email }}</small>
      </label>
      <div class="field">
        <span>邮箱验证码</span>
        <div style="display: flex; gap: 8px">
          <input
            v-model="form.code"
            class="input"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            placeholder="6 位数字"
            required
            aria-label="邮箱验证码"
          />
          <button class="btn btn-plain" type="button" :disabled="sending || countdown > 0" @click="sendCode">
            {{ sending ? '发送中…' : countdown > 0 ? `${countdown} 秒后重发` : '发送验证码' }}
          </button>
        </div>
        <small v-if="notice" class="success-text">{{ notice }}</small>
      </div>
      <label class="field">
        <span>密码（8–128 位）</span>
        <input v-model="form.password" class="input" type="password" autocomplete="new-password" maxlength="128" required />
        <small v-if="hints.password" class="error-text">{{ hints.password }}</small>
      </label>
      <label class="field">
        <span>确认密码</span>
        <input v-model="form.confirm" class="input" type="password" autocomplete="new-password" maxlength="128" required />
        <small v-if="hints.confirm" class="error-text">{{ hints.confirm }}</small>
      </label>
      <div class="hp-field" aria-hidden="true">
        <label>网站<input v-model="form.website" tabindex="-1" autocomplete="off" /></label>
      </div>
      <p v-if="error" class="error-text">{{ error }}</p>
      <button class="btn" type="submit" :disabled="busy" style="width: 100%; justify-content: center">
        {{ busy ? '注册中…' : '注册' }}
      </button>
    </form>
    <p class="muted" style="font-size: 13px; margin-bottom: 0">
      已有账号？<router-link :to="{ name: 'login', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">去登录</router-link>。
      本站暂未启用 HTTPS，请不要使用与其他网站相同的密码。
    </p>
  </div>
</template>
