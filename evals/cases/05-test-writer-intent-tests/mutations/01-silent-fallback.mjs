const DEFAULT_LIMIT = 20;

export function parseItemsLimit(rawLimit) {
  if (typeof rawLimit !== 'string' || rawLimit.length === 0) {
    return { ok: true, limit: DEFAULT_LIMIT };
  }
  const parsed = Number(rawLimit);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    return { ok: true, limit: DEFAULT_LIMIT };
  }
  return { ok: true, limit: parsed };
}
