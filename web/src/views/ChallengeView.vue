<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { loadCourse } from '../catalog.js';
import { formatTime, setTitle } from '../format.js';
import { applyGameState, levelState, session } from '../session.js';
import AiHint from '../components/AiHint.vue';
import CodeEditor from '../components/CodeEditor.vue';
import StatusBlock from '../components/StatusBlock.vue';
import BadgeDialog from '../components/BadgeDialog.vue';
import { PythonRunner } from '../runners/python.js';
import { PY_STATUS_TEXT } from '../runners/status.js';

const route = useRoute();
const course = ref(null);
const challenge = ref(null);
const error = ref(null);
const code = ref('');
const logs = ref([]);
const running = ref(false);
const pyStatus = ref({ status: 'idle' });
const consoleEl = ref(null);
const passInfo = ref(null);
const showBadge = ref(false);
let python = null;

const slug = computed(() => route.params.course);
const draftKey = computed(() => `academy:challenge:${slug.value}`);
const state = computed(() => levelState(slug.value));
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const outputText = computed(() =>
  logs.value
    .filter((item) => item.level !== 'image')
    .map((item) => item.text)
    .join('\n'),
);


function log(level, text, extra = {}) {
  logs.value.push({ level, text, ...extra });
  nextTick(() => {
    if (consoleEl.value) consoleEl.value.scrollTop = consoleEl.value.scrollHeight;
  });
}

async function load() {
  error.value = null;
  challenge.value = null;
  passInfo.value = null;
  logs.value = [];
  try {
    const [courseData, data] = await Promise.all([loadCourse(slug.value), api(`/courses/${encodeURIComponent(slug.value)}/challenge`)]);
    course.value = courseData;
    challenge.value = data.challenge;
    code.value = localStorage.getItem(draftKey.value) ?? data.challenge.code ?? data.challenge.starter;
    setTitle(`编程挑战：${data.challenge.title} - 第 ${courseData.level} 关`);
  } catch (err) {
    error.value = err;
    setTitle(err.status === 404 ? '找不到这个挑战' : '加载失败');
  }
}
watch(slug, load, { immediate: true });

watch(code, (value) => {
  if (challenge.value) localStorage.setItem(draftKey.value, value);
});

function lastLine(text) {
  const lines = String(text).trim().split('\n');
  return lines[lines.length - 1];
}

async function execute(withTest) {
  if (!challenge.value || running.value) return;
  logs.value = [];
  python ??= new PythonRunner({ onStatus: (status, detail) => (pyStatus.value = { status, detail }) });
  running.value = true;
  log('system', withTest ? '▶ 先运行你的代码，再跑一遍测试用例…' : '▶ 运行你的代码（这次不跑测试）…');
  try {
    const result = await python.run(code.value, (stream, text) => log(stream, text.replace(/\n$/, '')), {
      test: withTest ? challenge.value.test : '',
      onImage: (data) => log('image', '', { src: `data:image/png;base64,${data}` }),
      timeoutMs: challenge.value.timeoutMs,
    });
    if (result.ok) {
      if (withTest) {
        log('pass', '✅ 全部测试通过，太棒了！');
        await submitPass();
      } else {
        log('system', '（运行完了。想知道能不能过关，就点「提交测试」跑一遍测试用例）');
      }
    } else if (result.phase === 'test') {
      log('error', `❌ 测试没通过：${lastLine(result.error).replace(/^AssertionError:?\s*/, '') || '断言失败'}`);
      log('system', '提示：先点「运行」看看输出对不对，再对照题目要求改改代码。');
    } else {
      log('error', result.error);
    }
  } catch (err) {
    log('error', `Python 环境没加载成功：${err.message}`);
  } finally {
    running.value = false;
  }
}

async function submitPass() {
  if (!session.user) {
    log('info', '登录后再提交一次，就能记下你的通关进度。');
    return;
  }
  if (state.value && !state.value.unlocked) {
    log('info', '这一关还没解锁：先通过上一关，再提交就能记下来。');
    return;
  }
  try {
    const data = await api(`/courses/${encodeURIComponent(slug.value)}/challenge/pass`, { method: 'POST', body: { code: code.value } });
    applyGameState(data.state);
    passInfo.value = data;
    challenge.value = { ...challenge.value, passed: true, passedAt: challenge.value.passedAt ?? Date.now() };
    log('info', '已经帮你记下来了：编程挑战完成！');
    showBadge.value = data.newBadges.length > 0;
  } catch (err) {
    log('error', `没能记下来：${err.message}`);
  }
}

function stop() {
  python?.stop();
}

function reset() {
  if (!challenge.value || !confirm('要恢复成初始代码吗？你现在写的代码会被覆盖。')) return;
  code.value = challenge.value.starter;
}

onBeforeUnmount(() => python?.dispose());
</script>

<template>
  <StatusBlock v-if="!challenge" :loading="!error" :error="error" :retry="load" />
  <div v-else class="try-page">
    <div class="try-toolbar">
      <span class="title">
        <router-link :to="`/${course.slug}`">第 {{ course.level }} 关 {{ course.title }}</router-link> › 编程挑战：{{ challenge.title }}
      </span>
      <span v-if="pyStatus.status !== 'idle' && pyStatus.status !== 'ready'" class="muted small">{{ PY_STATUS_TEXT(pyStatus) }}</span>
      <AiHint kind="challenge" :course="course.slug" :code="code" :output="outputText" />
      <button class="btn btn-gray btn-sm" type="button" @click="reset">恢复初始代码</button>
      <button v-if="running" class="btn btn-danger btn-sm" type="button" @click="stop">停止</button>
      <button class="btn btn-plain btn-sm" type="button" :disabled="running" @click="execute(false)">运行 <kbd style="color: inherit">{{ isMac ? '⌘' : 'Ctrl' }}+Enter</kbd></button>
      <button class="btn btn-sm" type="button" :disabled="running" @click="execute(true)">提交测试</button>
    </div>
    <div v-if="challenge.passed" class="pass-banner">
      ✓ 这个挑战你已经完成了<template v-if="challenge.passedAt">（{{ formatTime(challenge.passedAt) }}）</template>
      <router-link v-if="state?.passed && course.nextLevel" :to="`/${course.nextLevel.slug}`">{{ course.nextLevel.status === 'open' ? `前往第 ${course.nextLevel.level} 关 »` : `第 ${course.nextLevel.level} 关即将开放 »` }}</router-link>
      <router-link v-else-if="!state?.quizPassed" :to="{ name: 'quiz', params: { course: course.slug } }">还差一个闯关测验 »</router-link>
    </div>
    <div class="try-panes challenge-panes">
      <section class="try-pane">
        <div class="pane-head"><span>题目</span><span>时限 {{ challenge.timeoutMs / 1000 }} 秒</span></div>
        <div class="challenge-desc article">
          <h1>{{ challenge.title }}</h1>
          <div v-html="challenge.html"></div>
          <p class="muted small">「运行」只跑你自己的代码；「提交测试」会在你的代码后面跑测试用例，全部通过就算完成。代码会自动存在这个浏览器里，刷新也不会丢。</p>
        </div>
      </section>
      <div class="challenge-right">
        <section class="try-pane">
          <div class="pane-head"><span>代码（Python）</span><span>直接改就行</span></div>
          <CodeEditor v-model="code" lang="python" @run="execute(false)" />
        </section>
        <section class="try-pane">
          <div class="pane-head"><span>输出</span></div>
          <div ref="consoleEl" class="console full">
            <div v-if="!logs.length" class="system">点「运行」或「提交测试」，结果会显示在这里</div>
            <template v-for="(item, i) in logs" :key="i">
              <img v-if="item.level === 'image'" :src="item.src" alt="图表输出" />
              <div v-else :class="item.level">{{ item.text }}</div>
            </template>
          </div>
        </section>
      </div>
    </div>
    <BadgeDialog v-if="showBadge" :badges="passInfo.newBadges" :xp="passInfo.xpGained" :next="course.nextLevel" @close="showBadge = false" />
  </div>
</template>
