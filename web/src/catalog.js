import { reactive } from 'vue';
import { api } from './api.js';

export const catalog = reactive({ stages: [], loaded: false, error: null });
const courseCache = new Map();
let pending = null;

export function loadCatalog(force = false) {
  if (catalog.loaded && !force) return Promise.resolve(catalog.stages);
  pending ??= api('/path')
    .then((data) => {
      catalog.stages = data.stages;
      catalog.loaded = true;
      catalog.error = null;
      return data.stages;
    })
    .catch((error) => {
      catalog.error = error;
      throw error;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function allLevels() {
  return catalog.stages.flatMap((stage) => stage.levels);
}

export async function loadCourse(slug) {
  if (courseCache.has(slug)) return courseCache.get(slug);
  const { course } = await api(`/courses/${encodeURIComponent(slug)}`);
  courseCache.set(slug, course);
  return course;
}

export function clearCourseCache() {
  courseCache.clear();
}

export const STAGE_NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
