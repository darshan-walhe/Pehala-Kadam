import express from 'express';
import { LESSONS } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, touchActiveDay } from '../middleware/auth.js';
import { ensureUserMetrics, recordEvent } from '../services/eventService.js';

export function createLessonsRouter(store) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
      const done = new Set(user.completedLessonIds || []);
      res.json({
        lessons: LESSONS.map((lesson) => ({
          ...lesson,
          completed: done.has(lesson.id),
        })),
        completedCount: done.size,
        totalCount: LESSONS.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/complete', requireAuth, async (req, res, next) => {
    try {
      const lessonId = req.params.id;
      const lesson = LESSONS.find((l) => l.id === lessonId);
      if (!lesson) {
        throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
      }

      const result = await store.transact((db) => {
        const user = db.users.find((u) => u.id === req.userId);
        if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
        touchActiveDay(user);

        if (!Array.isArray(user.completedLessonIds)) {
          user.completedLessonIds = [];
        }
        const alreadyCompleted = user.completedLessonIds.includes(lessonId);
        if (!alreadyCompleted) {
          user.completedLessonIds.push(lessonId);
          const metrics = ensureUserMetrics(db, user.id);
          metrics.lessonsDoneCount = user.completedLessonIds.length;
          recordEvent(db, {
            userId: user.id,
            type: 'lesson',
            title: `Completed lesson: ${lesson.title}`,
            description: lesson.keyTakeaway,
            meta: { lessonId },
          });
        }

        return {
          lessonId,
          alreadyCompleted,
          completedLessonIds: user.completedLessonIds,
          completedCount: user.completedLessonIds.length,
          totalCount: LESSONS.length,
        };
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
