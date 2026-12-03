export function getIdempotencyKey(req) {
  const headerKey = req.headers['idempotency-key'];
  const bodyKey = req.body && typeof req.body.idempotencyKey === 'string' ? req.body.idempotencyKey : '';
  const key = (typeof headerKey === 'string' ? headerKey : bodyKey).trim();
  return key || null;
}

export function findIdempotentResult(db, userId, scope, key) {
  if (!key) return null;
  const composite = `${userId}:${scope}:${key}`;
  return db.idempotency[composite] || null;
}

export function saveIdempotentResult(db, userId, scope, key, status, payload) {
  if (!key) return;
  const composite = `${userId}:${scope}:${key}`;
  db.idempotency[composite] = {
    status,
    payload,
    createdAt: new Date().toISOString(),
  };
}
