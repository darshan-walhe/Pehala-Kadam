import express from 'express';
import { CONFIG, INSTRUMENTS } from '../config/constants.js';
import { requireAuth } from '../middleware/auth.js';
import { tickAllPrices } from '../services/priceEngine.js';

export function createPricesRouter(store) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    try {
      const db = await store.read();
      const prices = INSTRUMENTS.map((meta) => {
        const state = db.instruments[meta.id];
        return {
          id: meta.id,
          name: meta.name,
          currentPricePaise: state?.currentPricePaise ?? meta.basePricePaise,
          previousPricePaise: state?.previousPricePaise ?? meta.basePricePaise,
          history: state?.history || [],
          tickCount: state?.tickCount || 0,
        };
      });
      res.json({
        simulated: true,
        tickIntervalMs: CONFIG.PRICE_TICK_INTERVAL_MS,
        prices,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/tick', requireAuth, async (req, res, next) => {
    try {
      const instruments = await tickAllPrices(store);
      res.json({ simulated: true, instruments });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
