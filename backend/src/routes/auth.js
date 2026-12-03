import express from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, signToken, touchActiveDay } from '../middleware/auth.js';
import { verifyPinHash } from '../store/seedData.js';

export function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    language: user.language || 'en',
    demoFailureMode: Boolean(user.demoFailureMode),
    walletBalancePaise: user.walletBalancePaise,
    lockedRewardsPaise: user.lockedRewardsPaise,
    totalRewardsEarnedPaise: user.totalRewardsEarnedPaise,
    totalWithdrawnProfitPaise: user.totalWithdrawnProfitPaise || 0,
    completedLessonIds: user.completedLessonIds || [],
    activeDays: user.activeDays || [],
  };
}

export function createAuthRouter(store) {
  const router = express.Router();

  router.post('/login', async (req, res, next) => {
    try {
      const phone = String(req.body?.phone || '').replace(/\D/g, '');
      const pin = String(req.body?.pin || '').trim();

      if (!/^\d{10}$/.test(phone)) {
        throw new AppError(400, 'INVALID_PHONE', 'Enter a valid 10-digit mobile number.');
      }
      if (!/^\d{4}$/.test(pin)) {
        throw new AppError(400, 'INVALID_PIN', 'Enter your 4-digit PIN.');
      }

      const result = await store.transact((db) => {
        const user = db.users.find((u) => u.phone === phone);
        if (!user || !verifyPinHash(pin, user.pinHash)) {
          throw new AppError(401, 'AUTH_FAILED', 'Incorrect phone number or 4-digit PIN.');
        }
        touchActiveDay(user);
        return {
          token: signToken(user),
          user: sanitizeUser(user),
        };
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) {
        throw new AppError(401, 'USER_NOT_FOUND', 'User session is no longer valid.');
      }
      res.json({ user: sanitizeUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/language', requireAuth, async (req, res, next) => {
    try {
      const language = String(req.body?.language || '').trim();
      if (!['en', 'hi', 'mr'].includes(language)) {
        throw new AppError(400, 'INVALID_LANGUAGE', 'Language must be en, hi, or mr.');
      }
      const user = await store.transact((db) => {
        const u = db.users.find((x) => x.id === req.userId);
        if (!u) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
        u.language = language;
        touchActiveDay(u);
        return sanitizeUser(u);
      });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/verify-pin', requireAuth, async (req, res, next) => {
    try {
      const pin = String(req.body?.pin || '').trim();
      if (!/^\d{4}$/.test(pin)) {
        throw new AppError(400, 'INVALID_PIN', 'Enter a 4-digit PIN.');
      }
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
      const valid = verifyPinHash(pin, user.pinHash);
      res.json({ valid });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
