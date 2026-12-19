import { reactive } from 'vue';
import { api } from './api.js';

export const session = reactive({
  user: null,
  ready: false,
  registration: null,
  progress: new Set(),
  bookmarks: new Set(),
  game: null,
});

const key = (course, lesson) => `${course}/${lesson}`;
let pending = null;

function setUser(user) {
  session.user = user;
  if (!user) {
    session.progress = new Set();
    session.bookmarks = new Set();
    session.game = null;
  }
}

export async function refreshGame() {
  if (!session.user) return null;
  try {
    session.game = await api('/me/game');
  } catch (error) {
    if (error.status === 401) setUser(null);
  }
  return session.game;
}

export function applyGameState(state) {
  if (state && session.user) session.game = state;
}

export function levelState(slug) {
  return session.game?.levels.find((item) => item.slug === slug) ?? null;
}

async function loadUserData() {
  if (!session.user) return;
  const [progress, bookmarks, game] = await Promise.all([api('/me/progress'), api('/me/bookmarks'), api('/me/game')]);
  session.progress = new Set(progress.progress.map((item) => key(item.course, item.lesson)));
  session.bookmarks = new Set(bookmarks.bookmarks.map((item) => key(item.course.slug, item.lesson.slug)));
  session.game = game;
}

export function ensureSession() {
  if (session.ready) return Promise.resolve(session.user);
  pending ??= (async () => {
    try {
      const { user } = await api('/auth/me');
      setUser(user);
      await loadUserData();
    } catch {
      setUser(null);
    } finally {
      session.ready = true;
      pending = null;
    }
    return session.user;
  })();
  return pending;
}

export async function login(username, password) {
  const { user } = await api('/auth/login', { method: 'POST', body: { username, password } });
  setUser(user);
  await loadUserData();
  return user;
}

let registrationPending = null;
export function loadRegistration() {
  if (session.registration) return Promise.resolve(session.registration);
  registrationPending ??= api('/auth/registration')
    .then((data) => {
      session.registration = data;
      return data;
    })
    .catch(() => ({ enabled: false }))
    .finally(() => {
      registrationPending = null;
    });
  return registrationPending;
}

export function sendRegisterCode(email, website = '') {
  return api('/auth/register/code', { method: 'POST', body: { email, website } });
}

export async function register(form) {
  const { user } = await api('/auth/register', { method: 'POST', body: form });
  setUser(user);
  await loadUserData();
  return user;
}

export async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } finally {
    setUser(null);
  }
}

function handleAuthError(error) {
  if (error.status === 401) setUser(null);
  throw error;
}

export const isCompleted = (course, lesson) => session.progress.has(key(course, lesson));
export const isBookmarked = (course, lesson) => session.bookmarks.has(key(course, lesson));

export async function setCompleted(course, lesson, completed) {
  const path = `/me/progress/${encodeURIComponent(course)}/${encodeURIComponent(lesson)}`;
  await api(path, { method: completed ? 'PUT' : 'DELETE' }).catch(handleAuthError);
  const next = new Set(session.progress);
  if (completed) next.add(key(course, lesson));
  else next.delete(key(course, lesson));
  session.progress = next;
  refreshGame();
}

export async function setBookmarked(course, lesson, bookmarked) {
  const path = `/me/bookmarks/${encodeURIComponent(course)}/${encodeURIComponent(lesson)}`;
  await api(path, { method: bookmarked ? 'PUT' : 'DELETE' }).catch(handleAuthError);
  const next = new Set(session.bookmarks);
  if (bookmarked) next.add(key(course, lesson));
  else next.delete(key(course, lesson));
  session.bookmarks = next;
}
