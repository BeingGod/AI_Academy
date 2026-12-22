<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { allLevels, catalog, loadCatalog } from '../catalog.js';
import { badgeSrc, formatTime } from '../format.js';
import { levelState, logout, refreshGame, session, setBookmarked } from '../session.js';
import RankCard from '../components/RankCard.vue';

const router = useRouter();
const bookmarks = ref([]);
const loadError = ref('');
const pwd = ref({ oldPassword: '', newPassword: '', confirm: '' });
const pwdMsg = ref({ ok: false, text: '' });
const pwdBusy = ref(false);

const levels = computed(() => (catalog.loaded ? allLevels() : []));
const openLevels = computed(() => levels.value.filter((level) => level.status === 'open'));

function statusText(level) {
  const state = levelState(level.slug);
  if (level.status === 'soon') return { text: '即将开放', cls: 'tag' };
  if (!state) return { text: '', cls: '' };
  if (state.passed) return { text: state.passedVia === 'skip' ? '已跳级通过' : '已通关', cls: 'tag tag-success' };
  if (state.unlocked) return { text: '进行中', cls: 'tag tag-primary' };
  return { text: '未解锁', cls: 'tag' };
}

async function load() {
  loadError.value = '';
  try {
    await Promise.all([loadCatalog(), refreshGame()]);
    bookmarks.value = (await api('/me/bookmarks')).bookmarks;
  } catch (err) {
    loadError.value = err.message;
  }
}

async function removeBookmark(item) {
  try {
    await setBookmarked(item.course.slug, item.lesson.slug, false);
    bookmarks.value = bookmarks.value.filter((b) => b !== item);
  } catch (err) {
    loadError.value = err.message;
  }
}

async function changePassword() {
  pwdMsg.value = { ok: false, text: '' };
  if (pwd.value.newPassword !== pwd.value.confirm) {
    pwdMsg.value = { ok: false, text: '两次输入的新密码不一样，再检查一下' };
    return;
  }
  pwdBusy.value = true;
  try {
    await api('/auth/password', {
      method: 'POST',
      body: { oldPassword: pwd.value.oldPassword, newPassword: pwd.value.newPassword },
    });
    pwd.value = { oldPassword: '', newPassword: '', confirm: '' };
    pwdMsg.value = { ok: true, text: '密码改好了，其他设备上的登录已经自动退出' };
  } catch (err) {
    pwdMsg.value = { ok: false, text: err.message };
  } finally {
    pwdBusy.value = false;
  }
}

async function doLogout() {
  await logout().catch(() => {});
  router.push('/');
}

onMounted(load);
</script>

<template>
  <div v-if="session.user" class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap">
      <div>
        <h1 style="margin: 0; font-size: 22px">{{ session.user.displayName }}</h1>
        <div class="muted" style="font-size: 13px">
          用户名 {{ session.user.username }}<template v-if="session.user.email"> · 邮箱 {{ session.user.email }}</template> · {{ session.user.role === 'admin' ? '管理员' : '学员' }} · 上次登录 {{ formatTime(session.user.lastLoginAt) }}
        </div>
      </div>
      <button class="btn btn-plain" type="button" @click="doLogout">退出登录</button>
    </div>
  </div>
  <p v-if="loadError" class="error-text">{{ loadError }}</p>

  <div v-if="session.game" class="card">
    <h2 class="card-title">等级与徽章</h2>
    <RankCard :game="session.game" style="max-width: 420px; margin-bottom: 18px" />
    <div class="badge-wall">
      <div v-for="level in levels" :key="level.slug" class="badge-item">
        <img class="badge-img" :class="{ locked: !levelState(level.slug)?.passed }" :src="badgeSrc(level.slug)" :alt="level.badge" />
        <b>{{ level.badge }}</b>
        <span v-if="levelState(level.slug)?.passed">{{ formatTime(levelState(level.slug).passedAt).split(' ')[0] }} 获得</span>
        <span v-else>通过第 {{ level.level }} 关获得</span>
      </div>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title">闯关进度</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>关卡</th><th>状态</th><th>章节</th><th>章末练习</th><th>闯关测验</th><th>编程挑战</th><th></th></tr></thead>
        <tbody>
          <tr v-for="level in openLevels" :key="level.slug">
            <td><router-link :to="`/${level.slug}`">第 {{ level.level }} 关 {{ level.title }}</router-link></td>
            <td><span v-if="statusText(level).text" :class="statusText(level).cls">{{ statusText(level).text }}</span></td>
            <td>{{ levelState(level.slug)?.lessonsDone ?? 0 }} / {{ level.lessonCount }}</td>
            <td>选择题 {{ levelState(level.slug)?.practiceSolved ?? 0 }} 道<template v-if="level.exerciseCount">，编程题 {{ levelState(level.slug)?.exercisesPassed ?? 0 }} / {{ level.exerciseCount }} 道</template></td>
            <td>
              <span v-if="levelState(level.slug)?.quizPassed" class="success-text">✓ 通过</span>
              <span v-else-if="levelState(level.slug)?.quizBest !== null && levelState(level.slug)?.quizBest !== undefined" class="muted">最好 {{ levelState(level.slug).quizBest }} 分</span>
              <span v-else class="muted">还没考</span>
            </td>
            <td>
              <template v-if="level.hasChallenge">
                <span v-if="levelState(level.slug)?.challengePassed" class="success-text">✓ 完成</span>
                <span v-else class="muted">还没完成</span>
              </template>
              <span v-else class="muted">—</span>
            </td>
            <td><router-link class="btn btn-sm btn-plain" :to="`/${level.slug}`">进入</router-link></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title">我的收藏</h2>
    <p v-if="!bookmarks.length" class="muted">还没有收藏章节。看到有用的章节，点一下「☆ 收藏」，以后就能在这里快速找到。</p>
    <div v-else class="table-wrap">
      <table class="data-table">
        <thead><tr><th>章节</th><th>关卡</th><th>收藏时间</th><th></th></tr></thead>
        <tbody>
          <tr v-for="item in bookmarks" :key="`${item.course.slug}/${item.lesson.slug}`">
            <td><router-link :to="`/${item.course.slug}/${item.lesson.slug}`">{{ item.lesson.title }}</router-link></td>
            <td>{{ item.course.title }}</td>
            <td class="muted">{{ formatTime(item.createdAt) }}</td>
            <td><button class="btn btn-danger btn-sm" type="button" @click="removeBookmark(item)">取消收藏</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title">修改密码</h2>
    <form style="max-width: 360px" @submit.prevent="changePassword">
      <label class="field"><span>当前密码</span><input v-model="pwd.oldPassword" class="input" type="password" autocomplete="current-password" required /></label>
      <label class="field"><span>新密码（8–128 位）</span><input v-model="pwd.newPassword" class="input" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
      <label class="field"><span>确认新密码</span><input v-model="pwd.confirm" class="input" type="password" autocomplete="new-password" required /></label>
      <p v-if="pwdMsg.text" :class="pwdMsg.ok ? 'success-text' : 'error-text'">{{ pwdMsg.text }}</p>
      <button class="btn" type="submit" :disabled="pwdBusy">修改密码</button>
    </form>
  </div>
</template>
