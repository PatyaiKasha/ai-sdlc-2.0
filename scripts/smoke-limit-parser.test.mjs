import assert from 'node:assert/strict';
import test from 'node:test';
import { parseItemsLimit } from './smoke-limit-parser.mjs';

test('AC-1 happy path returns parsed integers for valid limits', () => {
  assert.equal(parseItemsLimit('1'), 1);
  assert.equal(parseItemsLimit('25'), 25);
  assert.equal(parseItemsLimit('100'), 100);
});

test('AC-2 throws RangeError for out-of-range integer limits', () => {
  const outOfRangeInputs = ['0', '-5', '101'];

  for (const input of outOfRangeInputs) {
    assert.throws(
      () => parseItemsLimit(input),
      (err) => err instanceof RangeError && /between 1 and 100/i.test(err.message),
      `expected RangeError for input ${JSON.stringify(input)}`,
    );
  }
});

test('AC-2 throws TypeError for fractional and non-numeric limits', () => {
  const invalidInputs = ['1.5', 'abc', NaN];

  for (const input of invalidInputs) {
    assert.throws(
      () => parseItemsLimit(input),
      (err) => err instanceof TypeError && /integer/i.test(err.message),
      `expected TypeError for input ${JSON.stringify(input)}`,
    );
  }
});

test('AC-3 throws TypeError for missing or empty limit without default fallback', () => {
  const missingInputs = [undefined, null, '', '   ', '\t', '\n'];

  for (const input of missingInputs) {
    assert.throws(
      () => parseItemsLimit(input),
      (err) => err instanceof TypeError && /required/i.test(err.message),
      `expected TypeError for input ${JSON.stringify(input)}`,
    );
  }
});
