import { CONFIG, INSTRUMENTS } from '../config/constants.js';

export function getInstrumentMeta(instrumentId) {
  return INSTRUMENTS.find((i) => i.id === instrumentId) || null;
}

export function evaluatePosition(position, currentPricePaise) {
  const principalPaise = position.principalPaise;
  const buyPricePaise = position.buyPricePaise;

  if (position.status === 'withdrawn') {
    const finalValue = position.withdrawnPaise ?? principalPaise;
    const profitPaise = finalValue - principalPaise;
    const profitBps = principalPaise > 0 ? Math.round((profitPaise * 10000) / principalPaise) : 0;
    return {
      ...position,
      currentPricePaise: position.withdrawnPricePaise ?? currentPricePaise,
      currentValuePaise: finalValue,
      profitPaise,
      profitBps,
      profitPercent: Number((profitBps / 100).toFixed(2)),
      unlockThresholdBps: CONFIG.UNLOCK_PROFIT_BPS,
      unlockThresholdPercent: Number((CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(2)),
      progressToUnlock: 1,
      eligibleToWithdraw: false,
      statusLabel: 'Withdrawn to wallet',
    };
  }

  const effectivePrice = currentPricePaise || buyPricePaise;
  const currentValuePaise = Math.round((principalPaise * effectivePrice) / buyPricePaise);
  const profitPaise = currentValuePaise - principalPaise;
  const profitBps = principalPaise > 0 ? Math.round((profitPaise * 10000) / principalPaise) : 0;
  const eligibleToWithdraw = profitBps >= CONFIG.UNLOCK_PROFIT_BPS && profitPaise >= 1;
  const progressToUnlock = Math.max(0, Math.min(1, profitBps / CONFIG.UNLOCK_PROFIT_BPS));

  return {
    ...position,
    currentPricePaise: effectivePrice,
    currentValuePaise,
    profitPaise,
    profitBps,
    profitPercent: Number((profitBps / 100).toFixed(2)),
    unlockThresholdBps: CONFIG.UNLOCK_PROFIT_BPS,
    unlockThresholdPercent: Number((CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(2)),
    progressToUnlock,
    eligibleToWithdraw,
    statusLabel: eligibleToWithdraw
      ? 'Withdrawable to wallet'
      : `Locked - needs +${(CONFIG.UNLOCK_PROFIT_BPS / 100).toFixed(1)}% growth`,
  };
}

export function summarizePortfolio(db, userId) {
  const userPositions = db.positions.filter((p) => p.userId === userId);
  const evaluated = userPositions.map((pos) => {
    const instState = db.instruments[pos.instrumentId];
    const meta = getInstrumentMeta(pos.instrumentId);
    const ev = evaluatePosition(pos, instState?.currentPricePaise);
    return {
      ...ev,
      instrumentName: meta?.name || pos.instrumentId,
      instrumentNameHi: meta?.nameHi || meta?.name || pos.instrumentId,
      instrumentNameMr: meta?.nameMr || meta?.name || pos.instrumentId,
      category: meta?.category || 'Asset',
    };
  });

  const active = evaluated.filter((p) => p.status === 'active');
  const withdrawn = evaluated.filter((p) => p.status === 'withdrawn');

  const activePrincipalPaise = active.reduce((s, p) => s + p.principalPaise, 0);
  const activeCurrentValuePaise = active.reduce((s, p) => s + p.currentValuePaise, 0);
  const withdrawablePositionsPaise = active
    .filter((p) => p.eligibleToWithdraw)
    .reduce((s, p) => s + p.currentValuePaise, 0);
  const lockedInvestedPaise = active
    .filter((p) => !p.eligibleToWithdraw)
    .reduce((s, p) => s + p.currentValuePaise, 0);

  return {
    positions: evaluated.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    activeCount: active.length,
    withdrawnCount: withdrawn.length,
    activePrincipalPaise,
    activeCurrentValuePaise,
    activeProfitPaise: activeCurrentValuePaise - activePrincipalPaise,
    withdrawablePositionsPaise,
    lockedInvestedPaise,
  };
}
