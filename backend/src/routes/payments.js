import crypto from 'node:crypto';
import express from 'express';
import { CONFIG } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, touchActiveDay } from '../middleware/auth.js';
import { findIdempotentResult, getIdempotencyKey, saveIdempotentResult } from '../middleware/idempotency.js';
import { verifyPinHash } from '../store/seedData.js';
import { defaultPaymentProvider } from '../services/paymentProvider.js';
import { calculateRewardPaise } from '../services/rewardService.js';
import { ensureUserMetrics, recordEvent } from '../services/eventService.js';

function isValidUpiOrPhone(handle) {
  const trimmed = String(handle || '').trim();
  return /^[\w.-]+@[\w.-]+$/.test(trimmed) || /^\d{10}$/.test(trimmed);
}

export function createPaymentsRouter(store, { paymentProvider = defaultPaymentProvider, randomFn = Math.random } = {}) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const payments = db.payments
        .filter((p) => p.userId === req.userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.json({ payments });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const idempotencyKey = getIdempotencyKey(req);
      const { payeeId, payeeName, payeeHandle, amountPaise, pin, note = '' } = req.body || {};

      if (!Number.isInteger(amountPaise) || amountPaise < CONFIG.MIN_PAYMENT_PAISE || amountPaise > CONFIG.MAX_PAYMENT_PAISE) {
        throw new AppError(
          400,
          'INVALID_AMOUNT',
          `Enter a valid amount between ₹${CONFIG.MIN_PAYMENT_PAISE / 100} and ₹${CONFIG.MAX_PAYMENT_PAISE / 100}.`
        );
      }

      if (!/^\d{4}$/.test(String(pin || '').trim())) {
        throw new AppError(400, 'INVALID_PIN', 'Enter your 4-digit PIN to confirm.');
      }

      const result = await store.transact(async (db) => {
        const cached = findIdempotentResult(db, req.userId, 'payment', idempotencyKey);
        if (cached) {
          return { ...cached, idempotentReplay: true };
        }

        const user = db.users.find((u) => u.id === req.userId);
        if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

        if (!verifyPinHash(String(pin).trim(), user.pinHash)) {
          throw new AppError(401, 'PIN_MISMATCH', 'Incorrect 4-digit PIN. Please try again.');
        }

        let resolvedPayee = null;
        if (payeeId) {
          resolvedPayee = db.payees.find((p) => p.id === payeeId && p.userId === user.id);
        }
        const finalHandle = resolvedPayee ? resolvedPayee.upiId : String(payeeHandle || '').trim();
        const finalName = resolvedPayee ? resolvedPayee.name : String(payeeName || finalHandle).trim();

        if (!finalHandle || !isValidUpiOrPhone(finalHandle)) {
          throw new AppError(400, 'INVALID_PAYEE', 'Enter a valid UPI ID (e.g. name@upi) or 10-digit mobile number.');
        }

        if (user.walletBalancePaise < amountPaise) {
          throw new AppError(
            400,
            'INSUFFICIENT_BALANCE',
            `Insufficient simulated wallet balance. Available: ₹${(user.walletBalancePaise / 100).toFixed(2)}.`
          );
        }

        touchActiveDay(user);

        const transfer = await paymentProvider.initiateTransfer({
          fromUserId: user.id,
          payee: { name: finalName, handle: finalHandle },
          amountPaise,
          note: String(note || '').slice(0, 80),
          demoFailureMode: Boolean(user.demoFailureMode),
          randomFn,
        });

        const nowIso = new Date().toISOString();
        const paymentRecord = {
          id: `pay-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          payeeId: resolvedPayee?.id || null,
          payeeName: finalName,
          payeeHandle: finalHandle,
          amountPaise,
          note: String(note || '').slice(0, 80),
          status: transfer.status,
          referenceId: transfer.referenceId,
          provider: transfer.provider,
          failureReason: transfer.failureReason || null,
          rewardPaise: 0,
          simulated: true,
          createdAt: nowIso,
        };

        if (transfer.status === 'failed') {
          db.payments.unshift(paymentRecord);
          recordEvent(db, {
            userId: user.id,
            type: 'payment_failed',
            title: `Payment failed to ${finalName}`,
            description: transfer.failureReason,
            amountPaise,
            meta: { paymentId: paymentRecord.id },
          });

          const payload = {
            success: false,
            payment: paymentRecord,
            reward: null,
            walletBalancePaise: user.walletBalancePaise,
            lockedRewardsPaise: user.lockedRewardsPaise,
          };
          saveIdempotentResult(db, user.id, 'payment', idempotencyKey, 200, payload);
          return { status: 200, payload };
        }

        // Deduct wallet & credit LOCKED reward vault atomically
        user.walletBalancePaise -= amountPaise;
        const rewardCalc = calculateRewardPaise(amountPaise, user.totalRewardsEarnedPaise || 0);
        paymentRecord.rewardPaise = rewardCalc.rewardPaise;
        db.payments.unshift(paymentRecord);

        let rewardRecord = null;
        if (rewardCalc.rewardPaise > 0) {
          user.lockedRewardsPaise += rewardCalc.rewardPaise;
          user.totalRewardsEarnedPaise = (user.totalRewardsEarnedPaise || 0) + rewardCalc.rewardPaise;
          rewardRecord = {
            id: `rew-${crypto.randomUUID().slice(0, 8)}`,
            userId: user.id,
            paymentId: paymentRecord.id,
            amountPaise: rewardCalc.rewardPaise,
            status: 'locked',
            cappedByPayment: rewardCalc.cappedByPayment,
            cappedByUser: rewardCalc.cappedByUser,
            createdAt: nowIso,
          };
          db.rewards.unshift(rewardRecord);
        }

        const metrics = ensureUserMetrics(db, user.id);
        metrics.paymentsCount += 1;
        if (rewardCalc.rewardPaise > 0) {
          metrics.rewardsCount += 1;
        }

        recordEvent(db, {
          userId: user.id,
          type: 'payment',
          title: `Paid ${finalName}`,
          description: note ? `${finalHandle} · ${note}` : finalHandle,
          amountPaise,
          meta: { paymentId: paymentRecord.id, referenceId: paymentRecord.referenceId },
        });

        if (rewardCalc.rewardPaise > 0) {
          recordEvent(db, {
            userId: user.id,
            type: 'reward',
            title: 'Reward added to Locked Vault',
            description: `2% reward from payment to ${finalName}`,
            amountPaise: rewardCalc.rewardPaise,
            meta: { rewardId: rewardRecord.id, paymentId: paymentRecord.id },
          });
        }

        const payload = {
          success: true,
          payment: paymentRecord,
          reward: rewardRecord,
          rewardMeta: rewardCalc,
          walletBalancePaise: user.walletBalancePaise,
          lockedRewardsPaise: user.lockedRewardsPaise,
          totalRewardsEarnedPaise: user.totalRewardsEarnedPaise,
        };
        saveIdempotentResult(db, user.id, 'payment', idempotencyKey, 201, payload);
        return { status: 201, payload };
      });

      res.status(result.status).json(result.payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
