export function parseItemsLimit(rawLimit) {
  if (
    rawLimit === undefined ||
    rawLimit === null ||
    (typeof rawLimit === 'string' && rawLimit.trim() === '')
  ) {
    throw new TypeError('Query parameter "limit" is required');
  }

  const parsed = Number(rawLimit);
  if (Number.isNaN(parsed) || !Number.isInteger(parsed)) {
    throw new TypeError(
      `Invalid limit "${rawLimit}": expected an integer between 1 and 100`,
    );
  }

  if (parsed < 1 || parsed > 100) {
    throw new RangeError(`Invalid limit "${rawLimit}": expected value between 1 and 100`);
  }

  return parsed;
}