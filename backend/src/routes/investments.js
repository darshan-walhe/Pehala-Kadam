import crypto from 'node:crypto';
import express from 'express';
import { CONFIG, INSTRUMENTS } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, touchActiveDay } from '../middleware/auth.js';
import { findIdempotentResult, getIdempotencyKey, saveIdempotentResult } from '../middleware/idempotency.js';
import { verifyPinHash } from '../store/seedData.js';
import { evaluatePosition, getInstrumentMeta, summarizePortfolio } from '../services/investmentService.js';
import { ensureUserMetrics, recordEvent } from '../services/eventService.js';

export function createInvestmentsRouter(store) {
  const router = express.Router();

  router.get('/instruments', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const list = INSTRUMENTS.map((meta) => {
        const state = db.instruments[meta.id] || {
          currentPricePaise: meta.basePricePaise,
          previousPricePaise: meta.basePricePaise,
          history: [{ pricePaise: meta.basePricePaise, timestamp: new Date().toISOString() }],
        };
        const changePaise = state.currentPricePaise - (state.previousPricePaise || state.currentPricePaise);
        const changeBps = state.previousPricePaise
          ? Math.round((changePaise * 10000) / state.previousPricePaise)
          : 0;
        const baseChangePaise = state.currentPricePaise - meta.basePricePaise;
        const baseChangeBps = Math.round((baseChangePaise * 10000) / meta.basePricePaise);

        return {
          ...meta,
          simulated: true,
          currentPricePaise: state.currentPricePaise,
          previousPricePaise: state.previousPricePaise,
          changePaise,
          changeBps,
          changePercent: Number((changeBps / 100).toFixed(2)),
          sessionChangePercent: Number((baseChangeBps / 100).toFixed(2)),
          history: state.history,
          tickCount: state.tickCount || 0,
        };
      });

      res.json({
        simulated: true,
        disclaimer: 'Simulated prices for learning only. Not investment advice.',
        tickIntervalMs: CONFIG.PRICE_TICK_INTERVAL_MS,
        instruments: list,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/positions', requireAuth, async (req, res, next) => {
    try {
      const db = await store.read();
      const summary = summarizePortfolio(db, req.userId);
      res.json({
        simulated: true,
        disclaimer: 'Simulated prices for learning only. Not investment advice.',
        ...summary,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/buy', requireAuth, async (req, res, next) => {
    try {
      const idempotencyKey = getIdempotencyKey(req);
      const { instrumentId, amountPaise, pin } = req.body || {};

      const meta = getInstrumentMeta(instrumentId);
      if (!meta) {
        throw new AppError(400, 'INVALID_INSTRUMENT', 'Select a valid investment instrument.');
      }

      if (!Number.isInteger(amountPaise) || amountPaise < CONFIG.MIN_INVESTMENT_PAISE) {
        throw new AppError(
          400,
          'INVALID_AMOUNT',
          `Minimum simulated investment is ₹${CONFIG.MIN_INVESTMENT_PAISE / 100}.`
        );
      }

      if (!/^\d{4}$/.test(String(pin || '').trim())) {
        throw new AppError(400, 'INVALID_PIN', 'Enter your 4-digit PIN to confirm investment.');
      }

      const result = await store.transact((db) => {
        const cached = findIdempotentResult(db, req.userId, 'invest_buy', idempotencyKey);
        if (cached) {
          return { ...cached, idempotentReplay: true };
        }

        const user = db.users.find((u) => u.id === req.userId);
        if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

        if (!verifyPinHash(String(pin).trim(), user.pinHash)) {
          throw new AppError(401, 'PIN_MISMATCH', 'Incorrect 4-digit PIN. Please try again.');
        }

        if (user.lockedRewardsPaise < amountPaise) {
          throw new AppError(
            400,
            'INSUFFICIENT_LOCKED_REWARDS',
            `You have ₹${(user.lockedRewardsPaise / 100).toFixed(
              2
            )} in Locked Rewards. Make a simulated payment first to earn more rewards.`
          );
        }

        const instState = db.instruments[instrumentId];
        if (!instState) {
          throw new AppError(500, 'PRICE_UNAVAILABLE', 'Instrument price not initialized.');
        }

        touchActiveDay(user);
        user.lockedRewardsPaise -= amountPaise;

        const nowIso = new Date().toISOString();
        const position = {
          id: `pos-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          instrumentId,
          principalPaise: amountPaise,
          buyPricePaise: instState.currentPricePaise,
          fundingSource: 'locked_rewards',
          status: 'active',
          simulated: true,
          createdAt: nowIso,
        };
        db.positions.unshift(position);

        const metrics = ensureUserMetrics(db, user.id);
        metrics.investedCount += 1;
        metrics.totalInvestedPaise += amountPaise;

        recordEvent(db, {
          userId: user.id,
          type: 'investment',
          title: `Invested in ${meta.name}`,
          description: `From Locked Rewards · Needs +${(CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(1)}% growth to unlock`,
          amountPaise,
          meta: { positionId: position.id, instrumentId },
        });

        const evaluated = {
          ...evaluatePosition(position, instState.currentPricePaise),
          instrumentName: meta.name,
          instrumentNameHi: meta.nameHi,
          instrumentNameMr: meta.nameMr,
          category: meta.category,
        };

        const payload = {
          position: evaluated,
          lockedRewardsPaise: user.lockedRewardsPaise,
          walletBalancePaise: user.walletBalancePaise,
        };
        saveIdempotentResult(db, user.id, 'invest_buy', idempotencyKey, 201, payload);
        return { status: 201, payload };
      });

      res.status(result.status).json(result.payload);
    } catch (err) {
      next(err);
    }
  });

  router.post('/withdraw', requireAuth, async (req, res, next) => {
    try {
      const idempotencyKey = getIdempotencyKey(req);
      const { positionId } = req.body || {};

      if (!positionId) {
        throw new AppError(400, 'INVALID_POSITION', 'Position ID is required.');
      }

      const result = await store.transact((db) => {
        const cached = findIdempotentResult(db, req.userId, 'invest_withdraw', idempotencyKey);
        if (cached) {
          return { ...cached, idempotentReplay: true };
        }

        const user = db.users.find((u) => u.id === req.userId);
        if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

        const position = db.positions.find((p) => p.id === positionId && p.userId === user.id);
        if (!position) {
          throw new AppError(404, 'POSITION_NOT_FOUND', 'Investment position not found.');
        }

        if (position.status === 'withdrawn') {
          throw new AppError(400, 'ALREADY_WITHDRAWN', 'This position has already been withdrawn to your wallet.');
        }

        const instState = db.instruments[position.instrumentId];
        const evaluated = evaluatePosition(position, instState?.currentPricePaise);

        if (!evaluated.eligibleToWithdraw) {
          throw new AppError(
            400,
            'UNLOCK_THRESHOLD_NOT_MET',
            `Locked — needs at least +${(CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(1)}% growth (currently ${
              evaluated.profitPercent >= 0 ? '+' : ''
            }${evaluated.profitPercent}%).`
          );
        }

        touchActiveDay(user);
        const nowIso = new Date().toISOString();
        position.status = 'withdrawn';
        position.withdrawnPaise = evaluated.currentValuePaise;
        position.withdrawnProfitPaise = evaluated.profitPaise;
        position.withdrawnPricePaise = evaluated.currentPricePaise;
        position.withdrawnAt = nowIso;

        user.walletBalancePaise += evaluated.currentValuePaise;
        user.totalWithdrawnProfitPaise = (user.totalWithdrawnProfitPaise || 0) + evaluated.profitPaise;

        const metrics = ensureUserMetrics(db, user.id);
        metrics.withdrawnCount += 1;

        const meta = getInstrumentMeta(position.instrumentId);
        recordEvent(db, {
          userId: user.id,
          type: 'withdrawal',
          title: `Unlocked ${meta?.name || position.instrumentId} to wallet`,
          description: `Principal + profit (+${evaluated.profitPercent}%) moved to wallet`,
          amountPaise: evaluated.currentValuePaise,
          meta: { positionId: position.id, profitPaise: evaluated.profitPaise },
        });

        const payload = {
          withdrawnAmountPaise: evaluated.currentValuePaise,
          principalPaise: evaluated.principalPaise,
          profitPaise: evaluated.profitPaise,
          position: {
            ...evaluatePosition(position, evaluated.currentPricePaise),
            instrumentName: meta?.name || position.instrumentId,
          },
          walletBalancePaise: user.walletBalancePaise,
          lockedRewardsPaise: user.lockedRewardsPaise,
        };
        saveIdempotentResult(db, user.id, 'invest_withdraw', idempotencyKey, 200, payload);
        return { status: 200, payload };
      });

      res.status(result.status).json(result.payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
