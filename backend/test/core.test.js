import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { CONFIG } from '../src/config/constants.js';
import { calculateRewardPaise } from '../src/services/rewardService.js';
import { evaluatePosition } from '../src/services/investmentService.js';
import { createApp } from '../src/app.js';

function makeTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pehla-kadam-test-'));
  return { dir, dbPath: path.join(dir, 'db.json') };
}

async function startTestServer(options = {}) {
  const { dir, dbPath } = makeTempDbPath();
  const { app, store, stopPriceEngine } = createApp({
    dbPath,
    startPriceLoop: false,
    enableRateLimit: false,
    ...options,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `https://pehala-kadam-4l4b6cedj-darshans-projects-70687de6.vercel.app`;

  async function request(method, urlPath, { token, body, headers = {} } = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  async function loginDemo() {
    const res = await request('POST', '/auth/login', {
      body: { phone: '9876543210', pin: '1234' },
    });
    assert.equal(res.status, 200);
    return res.data.token;
  }

  async function cleanup() {
    stopPriceEngine();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { baseUrl, store, request, loginDemo, cleanup };
}

test('calculateRewardPaise applies 2% rounded, per-payment cap, and per-user cap', () => {
  // ₹500.00 = 50000 paise -> 2% = 1000 paise (₹10.00)
  const r1 = calculateRewardPaise(50000, 0);
  assert.equal(r1.rewardPaise, 1000);
  assert.equal(r1.cappedByPayment, false);
  assert.equal(r1.cappedByUser, false);

  // Rounding check: ₹1.25 = 125 paise -> 2% = 2.5 paise -> rounds to 3 paise
  const rRound = calculateRewardPaise(125, 0);
  assert.equal(rRound.rewardPaise, 3);

  // Per-payment cap check: ₹4,000.00 = 400000 paise -> uncapped 8000, capped at 5000 (₹50)
  const rPayCap = calculateRewardPaise(400000, 0);
  assert.equal(rPayCap.uncappedPaise, 8000);
  assert.equal(rPayCap.rewardPaise, CONFIG.REWARD_PER_PAYMENT_CAP_PAISE);
  assert.equal(rPayCap.cappedByPayment, true);

  // Per-user cap check: remaining user cap = 2000 paise, payment uncapped = 4000 -> capped at 2000
  const alreadyEarned = CONFIG.REWARD_PER_USER_CAP_PAISE - 2000;
  const rUserCap = calculateRewardPaise(200000, alreadyEarned);
  assert.equal(rUserCap.rewardPaise, 2000);
  assert.equal(rUserCap.cappedByUser, true);
  assert.equal(rUserCap.remainingUserCapPaise, 0);

  // Zero remaining user cap -> 0 reward
  const rExhausted = calculateRewardPaise(50000, CONFIG.REWARD_PER_USER_CAP_PAISE);
  assert.equal(rExhausted.rewardPaise, 0);
  assert.equal(rExhausted.cappedByUser, true);
});

test('evaluatePosition enforces the +0.5% unlock threshold', () => {
  const pos = {
    id: 'pos-1',
    instrumentId: 'gold-24k',
    principalPaise: 10000, // ₹100.00
    buyPricePaise: 100000,
    status: 'active',
  };

  // +0.49% -> locked
  const below = evaluatePosition(pos, 100490);
  assert.equal(below.profitBps, 49);
  assert.equal(below.eligibleToWithdraw, false);
  assert.match(below.statusLabel, /Locked/);

  // +0.50% -> withdrawable
  const exact = evaluatePosition(pos, 100500);
  assert.equal(exact.profitBps, 50);
  assert.equal(exact.profitPaise, 50);
  assert.equal(exact.currentValuePaise, 10050);
  assert.equal(exact.eligibleToWithdraw, true);
});

test('Payments validate balance, lock 2% rewards, and prevent double submits via idempotency', async () => {
  const srv = await startTestServer();
  try {
    const token = await srv.loginDemo();

    // Insufficient balance check (wallet starts at ₹5,000 = 500000 paise)
    const tooHigh = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 600000,
        pin: '1234',
        idempotencyKey: 'pay-too-high',
      },
    });
    assert.equal(tooHigh.status, 400);
    assert.equal(tooHigh.data.error.code, 'INSUFFICIENT_BALANCE');

    // Valid payment of ₹500.00 (50000 paise) with idempotency key
    const p1 = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 50000,
        pin: '1234',
        note: 'Groceries',
        idempotencyKey: 'idem-pay-1',
      },
    });
    assert.equal(p1.status, 201);
    assert.equal(p1.data.success, true);
    assert.equal(p1.data.walletBalancePaise, 450000);
    assert.equal(p1.data.lockedRewardsPaise, 1000); // 2% of 50000 goes ONLY to locked vault
    assert.equal(p1.data.reward.amountPaise, 1000);

    // Replay same idempotency key -> no second debit or second reward
    const p1Replay = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 50000,
        pin: '1234',
        note: 'Groceries',
        idempotencyKey: 'idem-pay-1',
      },
    });
    assert.equal(p1Replay.status, 201);
    assert.equal(p1Replay.data.payment.id, p1.data.payment.id);
    assert.equal(p1Replay.data.walletBalancePaise, 450000);
    assert.equal(p1Replay.data.lockedRewardsPaise, 1000);
  } finally {
    await srv.cleanup();
  }
});

test('Demo mode ~5% failure only triggers when enabled and leaves wallet untouched', async () => {
  // Deterministic randomFn returning 0.01 (< 0.05)
  const srv = await startTestServer({ randomFn: () => 0.01 });
  try {
    const token = await srv.loginDemo();

    // Toggle demoFailureMode ON
    const toggleRes = await srv.request('PUT', '/demo/settings', {
      token,
      body: { demoFailureMode: true },
    });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.data.user.demoFailureMode, true);

    const failPay = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 50000,
        pin: '1234',
        idempotencyKey: 'fail-try-1',
      },
    });
    assert.equal(failPay.status, 200);
    assert.equal(failPay.data.success, false);
    assert.equal(failPay.data.payment.status, 'failed');
    assert.equal(failPay.data.walletBalancePaise, 500000);
    assert.equal(failPay.data.lockedRewardsPaise, 0);

    // Turn demoFailureMode OFF -> same payment succeeds on retry with new idempotency key
    await srv.request('PUT', '/demo/settings', {
      token,
      body: { demoFailureMode: false },
    });
    const retryPay = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 50000,
        pin: '1234',
        idempotencyKey: 'retry-try-2',
      },
    });
    assert.equal(retryPay.status, 201);
    assert.equal(retryPay.data.success, true);
    assert.equal(retryPay.data.walletBalancePaise, 450000);
    assert.equal(retryPay.data.lockedRewardsPaise, 1000);
  } finally {
    await srv.cleanup();
  }
});

test('Investment buy, +0.5% growth unlock rule, withdrawal to wallet, and idempotency', async () => {
  const srv = await startTestServer();
  try {
    const token = await srv.loginDemo();

    // Earn ₹50.00 (5000 paise) locked reward by paying ₹2,500.00
    const payRes = await srv.request('POST', '/payments', {
      token,
      body: {
        payeeId: 'payee-1',
        amountPaise: 250000,
        pin: '1234',
        idempotencyKey: 'earn-for-invest',
      },
    });
    assert.equal(payRes.data.lockedRewardsPaise, 5000);
    assert.equal(payRes.data.walletBalancePaise, 250000);

    // Buy ₹50.00 of Digital Gold from locked rewards
    const buyRes = await srv.request('POST', '/investments/buy', {
      token,
      body: {
        instrumentId: 'gold-24k',
        amountPaise: 5000,
        pin: '1234',
        idempotencyKey: 'buy-gold-1',
      },
    });
    assert.equal(buyRes.status, 201);
    assert.equal(buyRes.data.lockedRewardsPaise, 0);
    const posId = buyRes.data.position.id;

    // Replay buy idempotency -> must not fail with insufficient locked rewards
    const buyReplay = await srv.request('POST', '/investments/buy', {
      token,
      body: {
        instrumentId: 'gold-24k',
        amountPaise: 5000,
        pin: '1234',
        idempotencyKey: 'buy-gold-1',
      },
    });
    assert.equal(buyReplay.status, 201);
    assert.equal(buyReplay.data.position.id, posId);

    // Immediately attempt withdraw -> must fail (< +0.5% growth)
    const earlyWithdraw = await srv.request('POST', '/investments/withdraw', {
      token,
      body: { positionId: posId, idempotencyKey: 'wd-early' },
    });
    assert.equal(earlyWithdraw.status, 400);
    assert.equal(earlyWithdraw.data.error.code, 'UNLOCK_THRESHOLD_NOT_MET');

    // Simulate +1.0% price growth in store
    await srv.store.transact((db) => {
      const gold = db.instruments['gold-24k'];
      gold.currentPricePaise = Math.round(gold.currentPricePaise * 1.01);
    });

    // Now withdraw succeeds and moves principal + profit to wallet
    const okWithdraw = await srv.request('POST', '/investments/withdraw', {
      token,
      body: { positionId: posId, idempotencyKey: 'wd-ok-1' },
    });
    assert.equal(okWithdraw.status, 200);
    assert.equal(okWithdraw.data.principalPaise, 5000);
    assert.equal(okWithdraw.data.profitPaise, 50);
    assert.equal(okWithdraw.data.withdrawnAmountPaise, 5050);
    assert.equal(okWithdraw.data.walletBalancePaise, 255050);

    // Replay withdrawal idempotency -> returns exact same response without double-crediting
    const wdReplay = await srv.request('POST', '/investments/withdraw', {
      token,
      body: { positionId: posId, idempotencyKey: 'wd-ok-1' },
    });
    assert.equal(wdReplay.status, 200);
    assert.equal(wdReplay.data.walletBalancePaise, 255050);
  } finally {
    await srv.cleanup();
  }
});

test('Saathi offline fallback, lessons, metrics, and demo reset work cleanly', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  const srv = await startTestServer();
  try {
    const token = await srv.loginDemo();

    // Complete a lesson
    const lessonRes = await srv.request('POST', '/lessons/lesson-sip/complete', { token });
    assert.equal(lessonRes.status, 200);
    assert.equal(lessonRes.data.completedCount, 1);

    // Ask Saathi in Hindi to prepare a payment
    const aiRes = await srv.request('POST', '/assistant', {
      token,
      body: {
        message: 'Priya को 500 भेजो',
        language: 'hi',
        context: { currentScreen: 'Home' },
      },
    });
    assert.equal(aiRes.status, 200);
    assert.equal(aiRes.data.mode, 'offline');
    assert.equal(aiRes.data.actions[0].type, 'prepare_payment');
    assert.equal(aiRes.data.actions[0].amount, 500);

    // Ask Saathi about PIN -> safely refused
    const pinRes = await srv.request('POST', '/assistant', {
      token,
      body: { message: 'What is my PIN?', language: 'en' },
    });
    assert.equal(pinRes.status, 200);
    assert.match(pinRes.data.reply, /PIN/i);

    // Check real metrics
    const metricsRes = await srv.request('GET', '/events/metrics', { token });
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.data.metrics.lessonsDone, 1);
    assert.equal(metricsRes.data.metrics.assistantQuestions, 2);

    // Reset demo data
    const resetRes = await srv.request('POST', '/demo/reset');
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.user.walletBalancePaise, 500000);
    assert.equal(resetRes.data.user.completedLessonIds.length, 0);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    await srv.cleanup();
  }
});
