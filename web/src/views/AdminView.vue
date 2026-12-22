<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api.js';
import { clearCourseCache, loadCatalog } from '../catalog.js';
import { formatTime } from '../format.js';
import { session } from '../session.js';

const users = ref([]);
const index = ref(null);
const stats = ref(null);
const message = ref({ ok: false, text: '' });
const form = ref({ username: '', displayName: '', password: '', role: 'user' });
const busy = ref(false);

function notify(ok, text) {
  message.value = { ok, text };
}

async function load() {
  try {
    const [userData, indexData, statsData] = await Promise.all([api('/admin/users'), api('/admin/index'), api('/admin/stats')]);
    users.value = userData.users;
    index.value = indexData.index;
    stats.value = statsData;
  } catch (err) {
    notify(false, err.message);
  }
}

async function createUser() {
  busy.value = true;
  try {
    const { user } = await api('/admin/users', {
      method: 'POST',
      body: { ...form.value, displayName: form.value.displayName.trim() || form.value.username },
    });
    users.value.push(user);
    form.value = { username: '', displayName: '', password: '', role: 'user' };
    notify(true, `已创建用户 ${user.username}`);
  } catch (err) {
    notify(false, err.message);
  } finally {
    busy.value = false;
  }
}

async function patch(user, body, text) {
  try {
    const { user: updated } = await api(`/admin/users/${user.id}`, { method: 'PATCH', body });
    users.value = users.value.map((item) => (item.id === updated.id ? updated : item));
    notify(true, text);
  } catch (err) {
    notify(false, err.message);
  }
}

function toggleRole(user) {
  const role = user.role === 'admin' ? 'user' : 'admin';
  patch(user, { role }, `已将 ${user.username} 设为${role === 'admin' ? '管理员' : '学员'}`);
}

function toggleStatus(user) {
  const status = user.status === 'active' ? 'disabled' : 'active';
  if (status === 'disabled' && !confirm(`确定要禁用 ${user.username} 吗？禁用后他会被立刻退出登录。`)) return;
  patch(user, { status }, `已${status === 'active' ? '启用' : '禁用'} ${user.username}`);
}

function resetPassword(user) {
  const password = prompt(`给 ${user.username} 设一个新密码（8–128 位）：`);
  if (password === null) return;
  patch(user, { password }, `已重置 ${user.username} 的密码`);
}

async function reindex() {
  busy.value = true;
  try {
    const data = await api('/admin/reindex', { method: 'POST' });
    index.value = data.index;
    clearCourseCache();
    await loadCatalog(true);
    notify(true, `索引已重建：${data.index.courses} 个关卡，${data.index.lessons} 个章节，${data.index.questions} 道题，${data.index.exercises} 道编程练习，${data.index.challenges} 个编程挑战`);
  } catch (err) {
    notify(false, err.message);
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>

<template>
  <h1 style="font-size: 22px; margin-top: 0">管理后台</h1>
  <p v-if="message.text" :class="message.ok ? 'success-text' : 'error-text'">{{ message.text }}</p>

  <div class="card">
    <h2 class="card-title">内容索引</h2>
    <p v-if="index">
      关卡 {{ index.courses }} 个，章节 {{ index.lessons }} 个，题目 {{ index.questions }} 道，编程练习 {{ index.exercises }} 道，编程挑战 {{ index.challenges }} 个；上次建索引：{{ formatTime(index.indexedAt) }}
    </p>
    <p v-if="index?.lastError" class="error-text small">
      {{ formatTime(index.lastError.at) }} 自动重建失败，网站仍在使用上一次的索引：{{ index.lastError.message }}
    </p>
    <div class="admin-index-actions">
      <a v-if="index?.source === 'cms'" class="btn" href="/cms/admin/content/courses" target="_blank" rel="noopener">打开教程管理后台</a>
      <button class="btn btn-plain" type="button" :disabled="busy" @click="reindex">立即重建索引</button>
    </div>
    <p class="muted small" style="margin-bottom: 0">
      <template v-if="index?.source === 'cms'">教程、题库和编程挑战在教程管理后台（Directus）中编辑，保存后网站会在几秒内自动更新；也可以点「立即重建索引」手动更新。</template>
      <template v-else>当前从本地目录读取教程；修改文件后点「立即重建索引」更新。</template>
    </p>
  </div>

  <div v-if="stats" class="card">
    <h2 class="card-title">闯关统计</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>关卡</th><th>测验次数</th><th>测验通过率</th><th>测验通过人数</th><th>编程挑战完成人数</th><th>跳级测验次数</th></tr></thead>
        <tbody>
          <tr v-for="level in stats.levels" :key="level.slug">
            <td>第 {{ level.level }} 关 {{ level.title }}</td>
            <td>{{ level.attempts }}</td>
            <td>{{ level.attempts ? Math.round((level.passedAttempts / level.attempts) * 100) + '%' : '—' }}</td>
            <td>{{ level.quizPassedUsers }}</td>
            <td>{{ level.challengePassedUsers }}</td>
            <td>{{ level.skipAttempts }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <h3 style="font-size: 15px; margin: 18px 0 8px">正确率最低的题目（作答 ≥ 3 次）</h3>
    <p v-if="!stats.hardestQuestions.length" class="muted small">作答数据还不够多，暂时统计不出来。</p>
    <div v-else class="table-wrap">
      <table class="data-table">
        <thead><tr><th>关卡 / 题号</th><th>题目</th><th>正确率</th><th>作答次数</th></tr></thead>
        <tbody>
          <tr v-for="item in stats.hardestQuestions" :key="`${item.course}/${item.id}`">
            <td class="muted">{{ item.course }} / {{ item.id }}</td>
            <td class="article" style="padding: 9px 10px" v-html="item.questionHtml"></td>
            <td>{{ Math.round(item.rate * 100) }}%</td>
            <td>{{ item.answered }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2 class="card-title">新建用户</h2>
    <form class="inline-form" @submit.prevent="createUser">
      <label class="field"><span>用户名</span><input v-model="form.username" class="input" required pattern="[A-Za-z0-9_]{3,32}" title="3–32 位字母、数字或下划线" /></label>
      <label class="field"><span>显示名称</span><input v-model="form.displayName" class="input" maxlength="32" placeholder="不填就用用户名" /></label>
      <label class="field"><span>初始密码</span><input v-model="form.password" class="input" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
      <label class="field">
        <span>角色</span>
        <select v-model="form.role" class="input"><option value="user">学员</option><option value="admin">管理员</option></select>
      </label>
      <button class="btn" type="submit" :disabled="busy">创建</button>
    </form>
  </div>

  <div class="card">
    <h2 class="card-title">用户列表（{{ users.length }}）</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>ID</th><th>用户名</th><th>显示名称</th><th>邮箱</th><th>注册方式</th><th>角色</th><th>状态</th><th>创建时间</th><th>上次登录</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>{{ user.id }}</td>
            <td>{{ user.username }}</td>
            <td>{{ user.displayName }}</td>
            <td>{{ user.email || '—' }}</td>
            <td>{{ user.registeredVia === 'self' ? '自助注册' : '管理员创建' }}</td>
            <td><span class="tag" :class="{ 'tag-admin': user.role === 'admin' }">{{ user.role === 'admin' ? '管理员' : '学员' }}</span></td>
            <td>
              <span class="tag" :class="{ 'tag-disabled': user.status !== 'active' }">{{ user.status === 'active' ? '正常' : '已禁用' }}</span>
              <span v-if="user.lockedUntil" class="tag tag-disabled" style="margin-left: 4px">锁定中</span>
            </td>
            <td class="muted">{{ formatTime(user.createdAt) }}</td>
            <td class="muted">{{ formatTime(user.lastLoginAt) }}</td>
            <td style="white-space: nowrap">
              <template v-if="user.id !== session.user?.id">
                <button class="btn btn-plain btn-sm" type="button" @click="toggleRole(user)">{{ user.role === 'admin' ? '设为学员' : '设为管理员' }}</button>
                <button class="btn btn-sm" :class="user.status === 'active' ? 'btn-danger' : 'btn-plain'" type="button" @click="toggleStatus(user)" style="margin-left: 4px">
                  {{ user.status === 'active' ? '禁用' : '启用' }}
                </button>
                <button class="btn btn-plain btn-sm" type="button" style="margin-left: 4px" @click="resetPassword(user)">重置密码</button>
              </template>
              <router-link v-else class="muted small" to="/me">这是你自己（去「我的学习」改密码）</router-link>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.admin-index-actions { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 10px; }
</style>
