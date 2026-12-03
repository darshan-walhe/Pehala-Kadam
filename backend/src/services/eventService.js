import crypto from 'node:crypto';
import { computeStreakDays } from '../middleware/auth.js';

export function recordEvent(db, { userId, type, title, description = '', amountPaise = null, meta = null }) {
  const evt = {
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    type,
    title,
    description,
    amountPaise,
    meta,
    createdAt: new Date().toISOString(),
  };
  db.events.unshift(evt);
  if (db.events.length > 500) {
    db.events = db.events.slice(0, 500);
  }
  return evt;
}

export function ensureUserMetrics(db, userId) {
  if (!db.metrics[userId]) {
    db.metrics[userId] = {
      paymentsCount: 0,
      rewardsCount: 0,
      lessonsDoneCount: 0,
      investedCount: 0,
      totalInvestedPaise: 0,
      withdrawnCount: 0,
      assistantQuestionsCount: 0,
    };
  }
  return db.metrics[userId];
}

export function buildMetricsSummary(db, user) {
  const m = ensureUserMetrics(db, user.id);
  const activeDays = user.activeDays || [];
  return {
    paymentsMade: m.paymentsCount,
    rewardsEarnedPaise: user.totalRewardsEarnedPaise || 0,
    rewardsCount: m.rewardsCount,
    lessonsDone: (user.completedLessonIds || []).length,
    totalLessons: 3,
    investedAmountPaise: m.totalInvestedPaise || 0,
    investmentsCount: m.investedCount,
    withdrawnCount: m.withdrawnCount,
    daysActive: activeDays.length,
    streakDays: computeStreakDays(activeDays),
    assistantQuestions: m.assistantQuestionsCount,
  };
}
