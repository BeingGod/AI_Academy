import { Router } from 'express';
import { requireUser } from '../auth/middleware.js';
import { badRequest } from '../http.js';
import { passChallenge, passExercise, startQuiz, submitQuiz, userGameState } from '../game.js';

export function gameRouter(db, config) {
  const router = Router();

  router.get('/me/game', requireUser, (req, res) => {
    res.json(userGameState(db, req.user.id, config));
  });

  router.post('/courses/:course/quiz', requireUser, (req, res) => {
    const kind = req.body?.kind ?? 'level';
    res.status(201).json({ attempt: startQuiz(db, req.user, req.params.course, kind, config) });
  });

  router.post('/quiz-attempts/:id/submit', requireUser, (req, res) => {
    const id = /^\d{1,12}$/.test(req.params.id) ? Number(req.params.id) : NaN;
    if (!Number.isSafeInteger(id)) throw badRequest('测验编号不合法');
    res.json(submitQuiz(db, req.user, id, req.body, config));
  });

  router.post('/courses/:course/challenge/pass', requireUser, (req, res) => {
    res.json(passChallenge(db, req.user, req.params.course, req.body, config));
  });

  router.post('/courses/:course/exercises/:id/pass', requireUser, (req, res) => {
    res.json(passExercise(db, req.user, req.params.course, req.params.id, req.body, config));
  });

  return router;
}
