import express from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { buildMetricsSummary } from '../services/eventService.js';

export function createEventsRouter(store) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const typeFilter = String(req.query.type || 'all').trim().toLowerCase();
      const db = await store.read();
      let events = db.events.filter((e) => e.userId === req.userId);

      if (typeFilter && typeFilter !== 'all') {
        events = events.filter((e) => e.type === typeFilter);
      }

      res.json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.get('/metrics', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
      res.json({ metrics: buildMetricsSummary(db, user) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
