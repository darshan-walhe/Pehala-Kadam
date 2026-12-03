import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-e2e-'));
const dbPath = path.join(dir, 'db.json');

const { app, stopPriceEngine } = createApp({
  dbPath,
  startPriceLoop: false,
  enableRateLimit: true,
});

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function call(method, p, { token, body } = {}) {
  const res = await fetch(`${baseUrl}${p}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

try {
  // 1. Health
  const health = await call('GET', '/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  // 2. Login
  const login = await call('POST', '/auth/login', { body: { phone: '9876543210', pin: '1234' } });
  assert.equal(login.status, 200);
  const token = login.data.token;

  // 3. Auth endpoints
  assert.equal((await call('GET', '/auth/me', { token })).status, 200);
  assert.equal((await call('PUT', '/auth/language', { token, body: { language: 'hi' } })).status, 200);
  assert.equal((await call('POST', '/auth/verify-pin', { token, body: { pin: '1234' } })).data.valid, true);

  // 4. Wallet & Payees
  assert.equal((await call('GET', '/wallet', { token })).status, 200);
  assert.equal((await call('GET', '/payees', { token })).data.payees.length, 4);
  const newPayee = await call('POST', '/payees', {
    token,
    body: { name: 'Kavita Flowers', upiId: 'kavita@okaxis', category: 'Flowers' },
  });
  assert.equal(newPayee.status, 201);

  // 5. Payments (₹1,000 -> ₹20 locked reward)
  const pay = await call('POST', '/payments', {
    token,
    body: {
      payeeId: 'payee-1',
      amountPaise: 100000,
      pin: '1234',
      note: 'E2E Groceries',
      idempotencyKey: 'e2e-pay-1',
    },
  });
  assert.equal(pay.status, 201);
  assert.equal(pay.data.lockedRewardsPaise, 2000);
  assert.equal((await call('GET', '/payments', { token })).data.payments.length, 1);

  // 6. Rewards
  const rewards = await call('GET', '/rewards', { token });
  assert.equal(rewards.status, 200);
  assert.equal(rewards.data.lockedRewardsPaise, 2000);

  // 7. Lessons
  const lessons = await call('GET', '/lessons', { token });
  assert.equal(lessons.data.lessons.length, 3);
  const lessonDone = await call('POST', '/lessons/lesson-sip/complete', { token });
  assert.equal(lessonDone.data.completedCount, 1);

  // 8. Investments & Prices
  const insts = await call('GET', '/investments/instruments', { token });
  assert.equal(insts.data.instruments.length, 4);
  const buy = await call('POST', '/investments/buy', {
    token,
    body: {
      instrumentId: 'gold-24k',
      amountPaise: 2000,
      pin: '1234',
      idempotencyKey: 'e2e-buy-1',
    },
  });
  assert.equal(buy.status, 201);
  const posId = buy.data.position.id;

  assert.equal((await call('GET', '/prices', { token })).status, 200);
  // Tick prices until >= +0.5% growth
  for (let i = 0; i < 6; i += 1) {
    await call('POST', '/prices/tick', { token });
  }
  const positions = await call('GET', '/investments/positions', { token });
  const pos = positions.data.positions.find((p) => p.id === posId);
  assert.equal(pos.eligibleToWithdraw, true);

  const wd = await call('POST', '/investments/withdraw', {
    token,
    body: { positionId: posId, idempotencyKey: 'e2e-wd-1' },
  });
  assert.equal(wd.status, 200);
  assert.ok(wd.data.walletBalancePaise > 400000);

  // 9. Assistant (hint, text, voice base64)
  assert.equal((await call('GET', '/assistant/hint?screen=Rewards&language=hi', { token })).status, 200);
  const aiText = await call('POST', '/assistant', {
    token,
    body: { message: 'SIP क्या है?', language: 'hi', context: { currentScreen: 'Invest' } },
  });
  assert.equal(aiText.status, 200);
  assert.ok(aiText.data.reply.length > 0);

  const aiVoice = await call('POST', '/assistant/voice', {
    token,
    body: {
      audioBase64: Buffer.from('dummy-audio').toString('base64'),
      mimeType: 'audio/m4a',
      language: 'en',
    },
  });
  assert.equal(aiVoice.status, 200);
  assert.ok(aiVoice.data.reply.length > 0);

  // 10. Events & Metrics
  const events = await call('GET', '/events?type=all', { token });
  assert.ok(events.data.events.length >= 5);
  const metrics = await call('GET', '/events/metrics', { token });
  assert.equal(metrics.data.metrics.paymentsMade, 1);
  assert.equal(metrics.data.metrics.lessonsDone, 1);

  // 11. Demo settings & reset
  assert.equal((await call('PUT', '/demo/settings', { token, body: { demoFailureMode: true } })).status, 200);
  const reset = await call('POST', '/demo/reset');
  assert.equal(reset.status, 200);
  assert.equal(reset.data.user.walletBalancePaise, 500000);

  console.log('ALL ENDPOINTS VERIFIED E2E SUCCESSFULLY!');
} finally {
  stopPriceEngine();
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dir, { recursive: true, force: true });
}
