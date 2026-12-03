import { CONFIG, INSTRUMENTS } from '../config/constants.js';

// Deterministic PRNG step (Mulberry32 style)
function nextSeededRandom(seed) {
  let t = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  const value = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return { nextSeed: t >>> 0, value };
}

export function stepInstrumentPrice(instConfig, instState) {
  const { nextSeed, value } = nextSeededRandom(instState.seedState || 12345);
  // Centered random noise in [-1, +1]
  const noise = value * 2 - 1;
  // Slight positive drift + bounded random walk
  const deltaBps = instConfig.driftBps + Math.round(noise * instConfig.volatilityBps);
  const prevPrice = instState.currentPricePaise;
  const rawNext = Math.round((prevPrice * (10000 + deltaBps)) / 10000);
  // Keep price bounded away from collapse (at least 50% of base)
  const nextPrice = Math.max(Math.round(instConfig.basePricePaise * 0.5), rawNext);
  const nowIso = new Date().toISOString();

  instState.previousPricePaise = prevPrice;
  instState.currentPricePaise = nextPrice;
  instState.seedState = nextSeed;
  instState.tickCount = (instState.tickCount || 0) + 1;
  instState.history = [...(instState.history || []), { pricePaise: nextPrice, timestamp: nowIso }].slice(
    -CONFIG.PRICE_HISTORY_LIMIT
  );

  return instState;
}

export async function tickAllPrices(store) {
  return store.transact((db) => {
    for (const instConfig of INSTRUMENTS) {
      const instState = db.instruments[instConfig.id];
      if (instState) {
        stepInstrumentPrice(instConfig, instState);
      }
    }
    return db.instruments;
  });
}

export function startPriceEngine(store, intervalMs = CONFIG.PRICE_TICK_INTERVAL_MS) {
  const timer = setInterval(() => {
    tickAllPrices(store).catch((err) => {
      console.error('[PriceEngine] tick failed:', err.message);
    });
  }, intervalMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return () => clearInterval(timer);
}
