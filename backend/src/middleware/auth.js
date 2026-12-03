import jwt from 'jsonwebtoken';
import { CONFIG } from '../config/constants.js';
import { AppError } from './errorHandler.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, phone: user.phone },
    CONFIG.JWT_SECRET,
    { expiresIn: CONFIG.JWT_EXPIRES_IN }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Please log in with your phone number and PIN.'));
  }
  try {
    const payload = jwt.verify(token, CONFIG.JWT_SECRET);
    req.userId = payload.sub;
    return next();
  } catch {
    return next(new AppError(401, 'TOKEN_INVALID', 'Your session expired. Please log in again.'));
  }
}

export function touchActiveDay(user) {
  const today = new Date().toISOString().slice(0, 10);
  if (!Array.isArray(user.activeDays)) {
    user.activeDays = [today];
  } else if (!user.activeDays.includes(today)) {
    user.activeDays.push(today);
  }
}

export function computeStreakDays(activeDays = []) {
  if (!activeDays.length) return 0;
  const sorted = [...new Set(activeDays)].sort().reverse();
  let streak = 1;
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const curr = new Date(`${sorted[i]}T00:00:00Z`);
    const prev = new Date(`${sorted[i + 1]}T00:00:00Z`);
    const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}
