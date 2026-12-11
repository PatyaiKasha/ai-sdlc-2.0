import assert from 'node:assert/strict';
import test from 'node:test';
import { parseItemsLimit } from './smoke-limit-parser.mjs';

test('AC-1 happy path returns parsed integers for valid limits', () => {
  assert.equal(parseItemsLimit('1'), 1);
  assert.equal(parseItemsLimit('25'), 25);
  assert.equal(parseItemsLimit('100'), 100);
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
