<script setup>
import { computed, onMounted } from 'vue';
import { allLevels, catalog, loadCatalog, STAGE_NUMBERS } from '../catalog.js';
import { isCompleted, levelState, session } from '../session.js';
import { badgeSrc } from '../format.js';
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
  return { key: 'locked', label: '未解锁 · 教程可以先看', tag: 'tag' };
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
        <h1>零基础学习 AI Agent</h1>
        <div class="hero-actions">
          <router-link v-if="currentLevel" class="btn btn-lg btn-white" :to="`/${currentLevel.slug}`">
            {{ session.game ? `继续第 ${currentLevel.level} 关：${currentLevel.title}` : '从第 1 关开始学' }}
          </router-link>
          <router-link v-if="session.ready && !session.user" class="btn btn-lg btn-ghost" :to="{ name: 'register' }">注册账号，帮你记住进度</router-link>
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
                  ·<span class="tag tag-gold"><img class="tag-badge" :src="badgeSrc(level.slug)" alt="" />{{ level.badge }}</span>
                </div>
                <div v-if="levelState(level.slug)" class="level-progress">
                  <div class="progress-bar"><div :style="{ width: `${(lessonsDone(level) / level.lessonCount) * 100}%` }"></div></div>
                  <span>已学 {{ lessonsDone(level) }} / {{ level.lessonCount }} 章</span>
                </div>
                <div class="level-actions">
                  <router-link class="btn btn-sm" :to="continueLesson(level)">
                    {{ lessonsDone(level) || isDone(level) ? '继续学习' : '开始学习' }}
                  </router-link>
                  <router-link class="btn btn-sm btn-plain" :to="`/${level.slug}`">看看这一关</router-link>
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
          <li><b>读教程</b>：每章都是图文讲解，看到代码就点「尝试一下」，直接在浏览器里运行，随便改着玩。</li>
          <li><b>做练习</b>：章末有几道小题，一提交马上告诉你对不对、为什么，答对还能加经验。第 1–6 关每章还有编程练习，直接在页面里写代码、交给程序检查。</li>
          <li><b>闯关测验</b>：每关随机出 10 道题，答对 8 道就算过。</li>
          <li><b>编程挑战</b>：自己动手写一段代码，跑通所有测试用例就算完成（第 1–6 关有，第 7、8 关只考测验）。</li>
          <li><b>拿徽章</b>：通关后自动解锁下一关，还能拿到徽章。已经有基础？可以直接参加跳级测验。</li>
        </ol>
      </div>
      <div class="card">
        <h2 class="card-title">经验值</h2>
        <div class="small muted">学完一章 +10，练习答对一题 +5，编程练习通过一题 +10，通关一关 +100。经验攒够了等级（Lv）就会升，拿到的徽章都放在「我的学习」里。</div>
      </div>
    </aside>
  </div>
</template>
