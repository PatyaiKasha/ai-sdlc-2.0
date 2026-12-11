const INTEGER_PATTERN = /^[0-9]+$/;

export function parseItemsLimit(rawLimit) {
  if (typeof rawLimit !== 'string' || rawLimit.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Query parameter "limit" is required and must be an integer between 1 and 100.',
    };
  }
  if (!INTEGER_PATTERN.test(rawLimit)) {
    return {
      ok: false,
      status: 400,
      error: 'Query parameter "limit" must be an integer without decimals or extra characters.',
    };
  }
  const parsed = Number(rawLimit);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    return {
      ok: false,
      status: 400,
      error: 'Query parameter "limit" must be between 1 and 100.',
    };
  }
  return { ok: true, limit: parsed };
}
