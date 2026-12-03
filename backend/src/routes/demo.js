import express from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { sanitizeUser } from './auth.js';

export function createDemoRouter(store) {
  const router = express.Router();

  router.post('/reset', async (req, res, next) => {
    try {
      const fresh = await store.reset();
      const demoUser = fresh.users[0];
      res.json({
        reset: true,
        message: 'Demo data reset to starting state.',
        token: signToken(demoUser),
        user: sanitizeUser(demoUser),
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings', requireAuth, async (req, res, next) => {
    try {
      const { demoFailureMode } = req.body || {};
      if (typeof demoFailureMode !== 'boolean') {
        throw new AppError(400, 'INVALID_SETTING', 'demoFailureMode must be a boolean.');
      }

      const user = await store.transact((db) => {
        const u = db.users.find((x) => x.id === req.userId);
        if (!u) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
        u.demoFailureMode = demoFailureMode;
        return sanitizeUser(u);
      });

      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
