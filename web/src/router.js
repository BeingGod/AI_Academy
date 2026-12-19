import { createRouter, createWebHistory } from 'vue-router';
import { setTitle } from './format.js';
import { ensureSession, session } from './session.js';
import HomeView from './views/HomeView.vue';
import LevelView from './views/LevelView.vue';
import LessonView from './views/LessonView.vue';
import SearchView from './views/SearchView.vue';
import LoginView from './views/LoginView.vue';
import NotFoundView from './views/NotFoundView.vue';

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: '' } },
  { path: '/search', name: 'search', component: SearchView, meta: { title: '搜索' } },
  { path: '/login', name: 'login', component: LoginView, meta: { title: '登录' } },
  { path: '/register', name: 'register', component: () => import('./views/RegisterView.vue'), meta: { title: '注册' } },
  { path: '/me', name: 'me', component: () => import('./views/MeView.vue'), meta: { title: '我的学习', requiresAuth: true } },
  { path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue'), meta: { title: '管理后台', requiresAdmin: true } },
  { path: '/ask', name: 'ask', component: () => import('./views/AskView.vue'), meta: { title: 'AI 课程问答' } },
  { path: '/try/:course/:lesson/:n', name: 'try', component: () => import('./views/TryView.vue'), meta: { title: '在线运行', fullWidth: true } },
  { path: '/:course', name: 'level', component: LevelView },
  { path: '/:course/quiz', name: 'quiz', component: () => import('./views/QuizView.vue'), meta: { requiresAuth: true } },
  { path: '/:course/challenge', name: 'challenge', component: () => import('./views/ChallengeView.vue'), meta: { fullWidth: true } },
  { path: '/:course/:lesson', name: 'lesson', component: LessonView },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { title: '页面不存在' } },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    return savedPosition ?? { top: 0 };
  },
});

router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth && !to.meta.requiresAdmin) return true;
  await ensureSession();
  if (!session.user) return { name: 'login', query: { redirect: to.fullPath } };
  if (to.meta.requiresAdmin && session.user.role !== 'admin') return { name: 'home' };
  return true;
});

router.afterEach((to) => {
  if (to.meta.title !== undefined) setTitle(to.meta.title);
});
