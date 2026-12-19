<script setup>
import { computed, onMounted } from 'vue';
import { allLevels, catalog, loadCatalog, STAGE_NUMBERS } from '../catalog.js';
import { isCompleted, levelState, session } from '../session.js';
import StatusBlock from '../components/StatusBlock.vue';
import RankCard from '../components/RankCard.vue';

const retry = () => loadCatalog(true).catch(() => {});
onMounted(() => loadCatalog().catch(() => {}));

const currentLevel = computed(() => {
  const levels = allLevels().filter((level) => level.status === 'open');
  if (!session.game) return levels[0] ?? null;
  return levels.find((level) => !levelState(level.slug)?.passed && levelState(level.slug)?.unlocked) ?? levels[levels.length - 1] ?? null;
});

function stateOf(level) {
  if (level.status === 'soon') return { key: 'soon', label: '即将开放', tag: 'tag' };
  const state = levelState(level.slug);
  if (!state) return { key: 'open', label: '', tag: '' };
  if (state.passed) return { key: 'passed', label: state.passedVia === 'skip' ? '已跳级通过' : '已通关', tag: 'tag tag-success' };
  if (state.unlocked) return { key: 'unlocked', label: '进行中', tag: 'tag tag-primary' };
  return { key: 'locked', label: '未解锁 · 可先阅读', tag: 'tag' };
}

function nodeClass(level) {
  const key = stateOf(level).key;
  return {
    'is-soon': key === 'soon',
    'is-passed': key === 'passed',
    'is-unlocked': key === 'unlocked' || (key === 'open' && level.level === 1),
  };
}

function lessonsDone(level) {
  return levelState(level.slug)?.lessonsDone ?? 0;
}

function continueLesson(level) {
  const state = levelState(level.slug);
  if (!state || !state.lessonsDone) return `/${level.slug}/${level.firstLesson}`;
  return `/${level.slug}`;
}

function isDone(level) {
  return level.firstLesson && isCompleted(level.slug, level.firstLesson);
}
</script>

<template>
  <section class="hero">
    <div class="container">
      <div>
        <h1>从 Python 到 AI，一关一关往上走</h1>
        <p>Python → 数据处理 → 机器学习 → 深度学习 → 大模型 → Agent。图文教程配合浏览器内在线运行，每一关学完后通过闯关挑战，解锁下一关、赢取徽章。</p>
        <div class="hero-actions">
          <router-link v-if="currentLevel" class="btn btn-lg btn-white" :to="`/${currentLevel.slug}`">
            {{ session.game ? `继续第 ${currentLevel.level} 关：${currentLevel.title}` : '从第 1 关开始' }}
          </router-link>
          <router-link v-if="session.ready && !session.user" class="btn btn-lg btn-ghost" :to="{ name: 'register' }">注册以记录闯关进度</router-link>
        </div>
      </div>
      <RankCard v-if="session.game" :game="session.game" class="rank-card" />
    </div>
  </section>

  <StatusBlock v-if="!catalog.loaded" :loading="!catalog.error" :error="catalog.error" :retry="retry" />
  <div v-else class="home-layout">
    <div>
      <section v-for="(stage, si) in catalog.stages" :key="stage.name" class="stage">
        <header class="stage-head">
          <span class="stage-no">阶段{{ STAGE_NUMBERS[si] }}</span>
          <h2>{{ stage.name }}</h2>
          <p>{{ stage.summary }}</p>
        </header>
        <div class="level-list">
          <article v-for="level in stage.levels" :key="level.slug" class="level-node" :class="nodeClass(level)">
            <div class="node-dot">{{ stateOf(level).key === 'passed' ? '✓' : level.level }}</div>
            <div class="card level-card">
              <div class="level-top">
                <span class="level-no">第 {{ level.level }} 关</span>
                <span v-if="stateOf(level).label" :class="stateOf(level).tag">{{ stateOf(level).label }}</span>
              </div>
              <h3>
                <router-link :to="`/${level.slug}`">{{ level.title }}</router-link>
              </h3>
              <p>{{ level.summary }}</p>
              <div v-if="level.status === 'soon'" class="outline-tags">
                <span v-for="item in level.outline" :key="item" class="tag">{{ item }}</span>
              </div>
              <template v-else>
                <div class="level-meta">
                  <span>{{ level.lessonCount }} 章</span>·<span>闯关测验</span>
                  <template v-if="level.hasChallenge">·<span>编程挑战</span></template>
                  ·<span class="tag tag-gold">🏅 {{ level.badge }}</span>
                </div>
                <div v-if="levelState(level.slug)" class="level-progress">
                  <div class="progress-bar"><div :style="{ width: `${(lessonsDone(level) / level.lessonCount) * 100}%` }"></div></div>
                  <span>已学 {{ lessonsDone(level) }} / {{ level.lessonCount }} 章</span>
                </div>
                <div class="level-actions">
                  <router-link class="btn btn-sm" :to="continueLesson(level)">
                    {{ lessonsDone(level) || isDone(level) ? '继续学习' : '开始学习' }}
                  </router-link>
                  <router-link class="btn btn-sm btn-plain" :to="`/${level.slug}`">关卡详情与挑战</router-link>
                </div>
              </template>
            </div>
          </article>
        </div>
      </section>
    </div>
    <aside class="side-col">
      <div class="card">
        <h2 class="card-title">怎么闯关</h2>
        <ol class="how-list">
          <li><b>读教程</b>：每章图文讲解，代码点「尝试一下」直接在浏览器运行。</li>
          <li><b>做练习</b>：章末小练习即时判分、给出解析，答对得经验。</li>
          <li><b>闯关测验</b>：每关随机抽 10 题，答对 8 题过关。</li>
          <li><b>编程挑战</b>：写代码通过全部测试用例（第 1–6 关；第 7、8 关只考测验）。</li>
          <li><b>拿徽章</b>：通关解锁下一关并获得徽章，有基础可直接参加跳级测验。</li>
        </ol>
      </div>
      <div class="card">
        <h2 class="card-title">经验值</h2>
        <div class="small muted">学完一章 +10 · 练习答对 +5 · 通关 +100。经验累积提升等级 Lv，徽章展示在「我的学习」。</div>
      </div>
    </aside>
  </div>
</template>
