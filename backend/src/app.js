import cors from 'cors';
import express from 'express';
import { CONFIG } from './config/constants.js';
import { JsonStore } from './store/jsonStore.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { defaultPaymentProvider } from './services/paymentProvider.js';
import { startPriceEngine } from './services/priceEngine.js';
import { createAuthRouter } from './routes/auth.js';
import { createWalletRouter } from './routes/wallet.js';
import { createPaymentsRouter } from './routes/payments.js';
import { createRewardsRouter } from './routes/rewards.js';
import { createInvestmentsRouter } from './routes/investments.js';
import { createPricesRouter } from './routes/prices.js';
import { createLessonsRouter } from './routes/lessons.js';
import { createEventsRouter } from './routes/events.js';
import { createAssistantRouter } from './routes/assistant.js';
import { createDemoRouter } from './routes/demo.js';

export function createApp({
  dbPath = process.env.DB_PATH || './data/db.json',
  startPriceLoop = true,
  enableRateLimit = true,
  paymentProvider = defaultPaymentProvider,
  randomFn = Math.random,
} = {}) {
  const store = new JsonStore(dbPath);
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '12mb' }));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'pehla-kadam-backend',
      simulated: true,
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      model: (process.env.GEMINI_MODEL || CONFIG.DEFAULT_GEMINI_MODEL).trim(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/auth', createAuthRouter(store));
  app.use('/', createWalletRouter(store));
  app.use('/payments', createPaymentsRouter(store, { paymentProvider, randomFn }));
  app.use('/rewards', createRewardsRouter(store));
  app.use('/investments', createInvestmentsRouter(store));
  app.use('/prices', createPricesRouter(store));
  app.use('/lessons', createLessonsRouter(store));
  app.use('/events', createEventsRouter(store));
  app.use('/assistant', createAssistantRouter(store, { enableRateLimit }));
  app.use('/demo', createDemoRouter(store));

  app.use(notFoundHandler);
  app.use(errorHandler);

  let stopPriceEngine = () => {};
  if (startPriceLoop) {
    stopPriceEngine = startPriceEngine(store);
  }

  return { app, store, stopPriceEngine };
}
