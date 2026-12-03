import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { CONFIG } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, touchActiveDay } from '../middleware/auth.js';
import { ensureUserMetrics, recordEvent } from '../services/eventService.js';
import { summarizePortfolio } from '../services/investmentService.js';
import { buildProactiveHint } from '../services/fallbackAssistant.js';
import { askSaathi, transcribeAndAskSaathi } from '../services/geminiService.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export function createAssistantRouter(store, { enableRateLimit = true } = {}) {
  const router = express.Router();

  const limiter = enableRateLimit
    ? rateLimit({
        windowMs: CONFIG.ASSISTANT_RATE_LIMIT_WINDOW_MS,
        max: CONFIG.ASSISTANT_RATE_LIMIT_MAX,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
          res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many questions to Saathi right now. Please wait a few seconds.',
            },
          });
        },
      })
    : (_req, _res, next) => next();

  router.get('/hint', requireAuth, async (req, res, next) => {
    try {
      const screen = String(req.query.screen || 'Home');
      const db = await store.read();
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');
      const language = ['en', 'hi', 'mr'].includes(req.query.language)
        ? req.query.language
        : user.language || 'en';
      const portfolio = summarizePortfolio(db, user.id);

      res.json({
        screen,
        language,
        hint: buildProactiveHint({ screen, user, portfolio, language }),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireAuth, limiter, async (req, res, next) => {
    try {
      const { message, history = [], context = {}, language } = req.body || {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        throw new AppError(400, 'EMPTY_MESSAGE', 'Please enter a message for Saathi.');
      }

      const dbSnapshot = await store.read();
      const userSnapshot = dbSnapshot.users.find((u) => u.id === req.userId);
      if (!userSnapshot) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

      const chosenLang = ['en', 'hi', 'mr'].includes(language)
        ? language
        : userSnapshot.language || 'en';

      const response = await askSaathi({
        message: message.trim(),
        history: Array.isArray(history) ? history : [],
        context,
        language: chosenLang,
        db: dbSnapshot,
        user: userSnapshot,
      });

      await store.transact((db) => {
        const user = db.users.find((u) => u.id === req.userId);
        if (!user) return;
        touchActiveDay(user);
        const metrics = ensureUserMetrics(db, user.id);
        metrics.assistantQuestionsCount += 1;
        recordEvent(db, {
          userId: user.id,
          type: 'assistant',
          title: 'Asked Saathi',
          description: message.trim().slice(0, 80),
          meta: { mode: response.mode, language: chosenLang },
        });
      });

      res.json({
        ...response,
        language: chosenLang,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/voice', requireAuth, limiter, upload.single('audio'), async (req, res, next) => {
    try {
      let audioBuffer = req.file?.buffer || null;
      let mimeType = req.file?.mimetype || req.body?.mimeType || 'audio/m4a';

      if (!audioBuffer && req.body?.audioBase64) {
        audioBuffer = Buffer.from(String(req.body.audioBase64), 'base64');
      }

      if (!audioBuffer || audioBuffer.length === 0) {
        throw new AppError(400, 'MISSING_AUDIO', 'Audio recording is required.');
      }

      let context = {};
      let history = [];
      try {
        if (typeof req.body?.context === 'string') context = JSON.parse(req.body.context);
        else if (req.body?.context && typeof req.body.context === 'object') context = req.body.context;
      } catch {
        context = {};
      }
      try {
        if (typeof req.body?.history === 'string') history = JSON.parse(req.body.history);
        else if (Array.isArray(req.body?.history)) history = req.body.history;
      } catch {
        history = [];
      }

      const dbSnapshot = await store.read();
      const userSnapshot = dbSnapshot.users.find((u) => u.id === req.userId);
      if (!userSnapshot) throw new AppError(401, 'USER_NOT_FOUND', 'User not found.');

      const chosenLang = ['en', 'hi', 'mr'].includes(req.body?.language)
        ? req.body.language
        : userSnapshot.language || 'en';

      const response = await transcribeAndAskSaathi({
        audioBuffer,
        mimeType,
        history,
        context,
        language: chosenLang,
        db: dbSnapshot,
        user: userSnapshot,
      });

      await store.transact((db) => {
        const user = db.users.find((u) => u.id === req.userId);
        if (!user) return;
        touchActiveDay(user);
        const metrics = ensureUserMetrics(db, user.id);
        metrics.assistantQuestionsCount += 1;
        recordEvent(db, {
          userId: user.id,
          type: 'assistant',
          title: 'Voice question to Saathi',
          description: (response.transcript || 'Voice query').slice(0, 80),
          meta: { mode: response.mode, language: chosenLang },
        });
      });

      res.json({
        ...response,
        language: chosenLang,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
