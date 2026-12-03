import crypto from 'node:crypto';
import { INSTRUMENTS } from '../config/constants.js';

export function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin, storedHash) {
  const [salt, expectedHex] = String(storedHash).split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(String(pin), salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function buildInitialPriceSeries(instrument) {
  const points = [];
  let price = instrument.basePricePaise;
  // Generate 12 historical simulated ticks leading up to basePricePaise
  const now = Date.now();
  const offsets = [-12, -8, -4, -9, -5, -2, -6, -3, -1, -4, -2, 0];
  for (let i = 0; i < offsets.length; i += 1) {
    const p = Math.max(100, Math.round(price * (1 + offsets[i] * 0.001)));
    points.push({
      pricePaise: p,
      timestamp: new Date(now - (offsets.length - 1 - i) * 10000).toISOString(),
    });
  }
  return points;
}

export function buildSeedData() {
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const instrumentsState = {};
  for (const inst of INSTRUMENTS) {
    const history = buildInitialPriceSeries(inst);
    instrumentsState[inst.id] = {
      id: inst.id,
      currentPricePaise: history[history.length - 1].pricePaise,
      previousPricePaise: history[history.length - 2].pricePaise,
      history,
      tickCount: 0,
      seedState: hashSeed(inst.id),
    };
  }

  return {
    meta: {
      schemaVersion: 1,
      seededAt: nowIso,
    },
    users: [
      {
        id: 'user-asha-1',
        name: 'Asha Sharma',
        phone: '9876543210',
        pinHash: hashPin('1234'),
        language: 'en',
        demoFailureMode: false,
        walletBalancePaise: 500000, // ₹5,000.00 simulated balance
        lockedRewardsPaise: 0,
        totalRewardsEarnedPaise: 0,
        totalWithdrawnProfitPaise: 0,
        completedLessonIds: [],
        activeDays: [today],
        createdAt: nowIso,
      },
    ],
    payees: [
      {
        id: 'payee-1',
        userId: 'user-asha-1',
        name: 'Priya Kirana Store',
        upiId: 'priya.kirana@okaxis',
        phone: '9820011223',
        category: 'Groceries',
      },
      {
        id: 'payee-2',
        userId: 'user-asha-1',
        name: 'Riya Tailor & Boutique',
        upiId: 'riya.tailor@ybl',
        phone: '9820044556',
        category: 'Tailoring',
      },
      {
        id: 'payee-3',
        userId: 'user-asha-1',
        name: 'Sunita Dairy & Milk',
        upiId: 'sunita.dairy@paytm',
        phone: '9820077889',
        category: 'Daily Needs',
      },
      {
        id: 'payee-4',
        userId: 'user-asha-1',
        name: 'Meena Stationery',
        upiId: 'meena.books@upi',
        phone: '9811223344',
        category: 'School & Books',
      },
    ],
    payments: [],
    rewards: [],
    positions: [],
    events: [
      {
        id: 'evt-seed-1',
        userId: 'user-asha-1',
        type: 'account_seeded',
        title: 'Demo wallet ready',
        description: 'Started with ₹5,000.00 simulated balance',
        amountPaise: 500000,
        createdAt: nowIso,
      },
    ],
    metrics: {
      'user-asha-1': {
        paymentsCount: 0,
        rewardsCount: 0,
        lessonsDoneCount: 0,
        investedCount: 0,
        totalInvestedPaise: 0,
        withdrawnCount: 0,
        assistantQuestionsCount: 0,
      },
    },
    instruments: instrumentsState,
    idempotency: {},
  };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 123456789;
}
