import { Router } from 'express';
import { notFound } from '../http.js';
import { lessonExists } from '../content/repository.js';

export function meRouter(db) {
  const router = Router();

  function existingLesson(req) {
    const { course, lesson } = req.params;
    if (!lessonExists(db, course, lesson)) throw notFound('找不到这个章节');
    return { course, lesson };
  }

  router.get('/progress', (req, res) => {
    const progress = db
      .prepare(
        `SELECT p.course_slug, p.lesson_slug, p.completed_at
         FROM progress p JOIN lessons l ON l.course_slug = p.course_slug AND l.slug = p.lesson_slug
         WHERE p.user_id = ? ORDER BY p.completed_at DESC`,
      )
      .all(req.user.id)
      .map((row) => ({ course: row.course_slug, lesson: row.lesson_slug, completedAt: row.completed_at }));
    res.json({ progress });
  });

  router.put('/progress/:course/:lesson', (req, res) => {
    const { course, lesson } = existingLesson(req);
    db.prepare(
      'INSERT OR IGNORE INTO progress (user_id, course_slug, lesson_slug, completed_at) VALUES (?, ?, ?, ?)',
    ).run(req.user.id, course, lesson, Date.now());
    res.json({ course, lesson, completed: true });
  });

  router.delete('/progress/:course/:lesson', (req, res) => {
    const { course, lesson } = req.params;
    db.prepare('DELETE FROM progress WHERE user_id = ? AND course_slug = ? AND lesson_slug = ?').run(
      req.user.id,
      course,
      lesson,
    );
    res.json({ course, lesson, completed: false });
  });

  router.get('/bookmarks', (req, res) => {
    const bookmarks = db
      .prepare(
        `SELECT b.course_slug, b.lesson_slug, b.created_at, l.title AS lesson_title, c.title AS course_title
         FROM bookmarks b
         JOIN lessons l ON l.course_slug = b.course_slug AND l.slug = b.lesson_slug
         JOIN courses c ON c.slug = b.course_slug
         WHERE b.user_id = ? ORDER BY b.created_at DESC`,
      )
      .all(req.user.id)
      .map((row) => ({
        course: { slug: row.course_slug, title: row.course_title },
        lesson: { slug: row.lesson_slug, title: row.lesson_title },
        createdAt: row.created_at,
      }));
    res.json({ bookmarks });
  });

  router.put('/bookmarks/:course/:lesson', (req, res) => {
    const { course, lesson } = existingLesson(req);
    db.prepare(
      'INSERT OR IGNORE INTO bookmarks (user_id, course_slug, lesson_slug, created_at) VALUES (?, ?, ?, ?)',
    ).run(req.user.id, course, lesson, Date.now());
    res.json({ course, lesson, bookmarked: true });
  });

  router.delete('/bookmarks/:course/:lesson', (req, res) => {
    const { course, lesson } = req.params;
    db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND course_slug = ? AND lesson_slug = ?').run(
      req.user.id,
      course,
      lesson,
    );
    res.json({ course, lesson, bookmarked: false });
  });

  return router;
}
