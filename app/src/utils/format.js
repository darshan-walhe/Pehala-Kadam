export function formatINR(paise, { showSign = false } = {}) {
  const val = Number(paise || 0) / 100;
  const absFormatted = Math.abs(val).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val < 0) return `-₹${absFormatted}`;
  if (showSign && val > 0) return `+₹${absFormatted}`;
  return `₹${absFormatted}`;
}

export function formatPercent(pct, { showSign = true } = {}) {
  const num = Number(pct || 0);
  const fixed = Math.abs(num).toFixed(2);
  if (num < 0) return `-${fixed}%`;
  if (showSign && num > 0) return `+${fixed}%`;
  return `${fixed}%`;
}

export function createIdempotencyKey(prefix = 'op') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatShortTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function rupeesInputToPaise(str) {
  const cleaned = String(str || '').replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}
