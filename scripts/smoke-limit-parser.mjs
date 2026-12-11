export function parseItemsLimit(rawLimit) {
  if (rawLimit === undefined || rawLimit === null || rawLimit === '') {
    return 20;
  }

  const parsed = Number(rawLimit);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 100) {
    throw new RangeError(`Invalid limit "${rawLimit}": expected value between 1 and 100`);
  }

  return parsed;
}
