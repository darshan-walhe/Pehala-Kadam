import express from 'express';
import { CONFIG } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { summarizePortfolio } from '../services/investmentService.js';

export function createRewardsRouter(store) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

      const rewards = db.rewards
        .filter((r) => r.userId === user.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const portfolio = summarizePortfolio(db, user.id);

      res.json({
        simulated: true,
        lockedRewardsPaise: user.lockedRewardsPaise,
        totalRewardsEarnedPaise: user.totalRewardsEarnedPaise || 0,
        totalWithdrawnProfitPaise: user.totalWithdrawnProfitPaise || 0,
        withdrawablePositionsPaise: portfolio.withdrawablePositionsPaise,
        lockedInvestedPaise: portfolio.lockedInvestedPaise,
        rewardRateBps: CONFIG.REWARD_RATE_BPS,
        perPaymentCapPaise: CONFIG.REWARD_PER_PAYMENT_CAP_PAISE,
        perUserCapPaise: CONFIG.REWARD_PER_USER_CAP_PAISE,
        remainingUserCapPaise: Math.max(
          0,
          CONFIG.REWARD_PER_USER_CAP_PAISE - (user.totalRewardsEarnedPaise || 0)
        ),
        unlockThresholdBps: CONFIG.UNLOCK_PROFIT_BPS,
        rewards,
        positions: portfolio.positions,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
