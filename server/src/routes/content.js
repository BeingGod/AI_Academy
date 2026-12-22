import { Router } from 'express';
import { badRequest, notFound } from '../http.js';
import { getCourse, getExample, getLesson, listPath, searchLessons } from '../content/repository.js';
import { checkPractice, exercisesForLesson, getChallenge, practiceForLesson } from '../game.js';

export function contentRouter(db) {
  const router = Router();

  router.get('/path', (req, res) => {
    res.json({ stages: listPath(db) });
  });

  router.get('/courses/:course', (req, res) => {
    const course = getCourse(db, req.params.course);
    if (!course) throw notFound('找不到这一关');
    res.json({ course });
  });

  router.get('/courses/:course/lessons/:lesson', (req, res) => {
    const lesson = getLesson(db, req.params.course, req.params.lesson);
    if (!lesson) throw notFound('找不到这个章节');
    lesson.practice = practiceForLesson(db, req.params.course, req.params.lesson, req.user?.id);
    lesson.exercises = exercisesForLesson(db, req.params.course, req.params.lesson, req.user?.id);
    res.json({ lesson });
  });

  router.get('/courses/:course/lessons/:lesson/examples/:n', (req, res) => {
    const n = /^\d{1,4}$/.test(req.params.n) ? Number(req.params.n) : NaN;
    const example = Number.isInteger(n) ? getExample(db, req.params.course, req.params.lesson, n) : null;
    if (!example) throw notFound('找不到这个实例');
    res.json({ example });
  });

  router.get('/courses/:course/challenge', (req, res) => {
    res.json({ challenge: getChallenge(db, req.params.course, req.user?.id) });
  });

  router.post('/practice/check', (req, res) => {
    res.json(checkPractice(db, req.user, req.body));
  });

  router.get('/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) throw badRequest('请输入搜索关键词', 'EMPTY_QUERY');
    if ([...q].length > 50) throw badRequest('搜索关键词不能超过 50 个字符', 'QUERY_TOO_LONG');
    res.json({ q, results: searchLessons(db, q) });
  });

  return router;
}
