export function parseItemsLimit(rawLimit) {
  if (typeof rawLimit !== 'string' || rawLimit.trim().length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Query parameter "limit" is required.',
    };
  }
  const parsed = Number.parseInt(rawLimit, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 100) {
    return {
      ok: false,
      status: 400,
      error: 'Query parameter "limit" must be between 1 and 100.',
    };
  }
  return { ok: true, limit: parsed };
}
