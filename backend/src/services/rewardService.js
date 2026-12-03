import { CONFIG } from '../config/constants.js';

/**
 * Calculates integer paise reward for a successful payment.
 * Applies:
 * 1) REWARD_RATE_BPS (default 2% = 200 bps, rounded to nearest paisa)
 * 2) REWARD_PER_PAYMENT_CAP_PAISE
 * 3) REWARD_PER_USER_CAP_PAISE remaining room
 */
export function calculateRewardPaise(amountPaise, totalRewardsEarnedPaise = 0) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return {
      rewardPaise: 0,
      uncappedPaise: 0,
      cappedByPayment: false,
      cappedByUser: false,
      remainingUserCapPaise: Math.max(0, CONFIG.REWARD_PER_USER_CAP_PAISE - totalRewardsEarnedPaise),
    };
  }

  const uncappedPaise = Math.round((amountPaise * CONFIG.REWARD_RATE_BPS) / 10000);
  const afterPaymentCap = Math.min(uncappedPaise, CONFIG.REWARD_PER_PAYMENT_CAP_PAISE);
  const remainingUserCapPaise = Math.max(0, CONFIG.REWARD_PER_USER_CAP_PAISE - totalRewardsEarnedPaise);
  const rewardPaise = Math.min(afterPaymentCap, remainingUserCapPaise);

  return {
    rewardPaise,
    uncappedPaise,
    cappedByPayment: uncappedPaise > CONFIG.REWARD_PER_PAYMENT_CAP_PAISE,
    cappedByUser: afterPaymentCap > remainingUserCapPaise,
    remainingUserCapPaise: Math.max(0, remainingUserCapPaise - rewardPaise),
  };
}
