import crypto from 'node:crypto';
import express from 'express';
import { CONFIG } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { computeStreakDays, requireAuth, touchActiveDay } from '../middleware/auth.js';
import { summarizePortfolio } from '../services/investmentService.js';

export function createWalletRouter(store) {
  const router = express.Router();

  router.get('/wallet', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

      const portfolioSummary = summarizePortfolio(db, user.id);
      const remainingUserCapPaise = Math.max(
        0,
        CONFIG.REWARD_PER_USER_CAP_PAISE - (user.totalRewardsEarnedPaise || 0)
      );

      res.json({
        simulated: true,
        walletBalancePaise: user.walletBalancePaise,
        lockedRewardsPaise: user.lockedRewardsPaise,
        totalRewardsEarnedPaise: user.totalRewardsEarnedPaise,
        totalWithdrawnProfitPaise: user.totalWithdrawnProfitPaise || 0,
        rewardRateBps: CONFIG.REWARD_RATE_BPS,
        perPaymentRewardCapPaise: CONFIG.REWARD_PER_PAYMENT_CAP_PAISE,
        perUserRewardCapPaise: CONFIG.REWARD_PER_USER_CAP_PAISE,
        remainingUserCapPaise,
        unlockThresholdBps: CONFIG.UNLOCK_PROFIT_BPS,
        streakDays: computeStreakDays(user.activeDays),
        portfolioSummary,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/payees', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const payees = db.payees.filter((p) => p.userId === req.userId);
      res.json({ payees });
    } catch (err) {
      next(err);
    }
  });

  router.post('/payees', requireAuth, async (req, res, next) => {
    try {
      const name = String(req.body?.name || '').trim();
      const upiId = String(req.body?.upiId || '').trim();
      const phone = String(req.body?.phone || '').replace(/\D/g, '');
      const category = String(req.body?.category || 'Personal').trim();

      if (!name || name.length < 2) {
        throw new AppError(400, 'INVALID_PAYEE', 'Payee name is required.');
      }
      if (!upiId && !/^\d{10}$/.test(phone)) {
        throw new AppError(400, 'INVALID_PAYEE', 'Provide a valid UPI ID or 10-digit phone number.');
      }

      const payee = await store.transact((db) => {
        const user = db.users.find((u) => u.id === req.userId);
        if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
        touchActiveDay(user);

        const created = {
          id: `payee-${crypto.randomUUID().slice(0, 8)}`,
          userId: req.userId,
          name,
          upiId: upiId || `${phone}@upi`,
          phone: phone || '',
          category,
        };
        db.payees.push(created);
        return created;
      });

      res.status(201).json({ payee });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
