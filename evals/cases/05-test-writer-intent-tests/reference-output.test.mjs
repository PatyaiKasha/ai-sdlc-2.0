import assert from 'node:assert/strict';
import test from 'node:test';
import { parseItemsLimit } from './subject.mjs';

test('AC-1: accepts valid integer limits including boundaries 1 and 100', () => {
  assert.deepEqual(parseItemsLimit('1'), { ok: true, limit: 1 });
  assert.deepEqual(parseItemsLimit('25'), { ok: true, limit: 25 });
  assert.deepEqual(parseItemsLimit('100'), { ok: true, limit: 100 });
});

test('AC-2: rejects out-of-range, decimal, trailing-char, and blank values with 400', () => {
  for (const invalid of ['0', '-5', '101', '1.5', '20px', '', '   ']) {
    const result = parseItemsLimit(invalid);
    assert.equal(result.ok, false, `expected failure for ${JSON.stringify(invalid)}`);
    assert.equal(result.status, 400);
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
});

test('AC-3: fails loud on missing or non-numeric input without silent default fallback', () => {
  for (const missing of [undefined, null, 'abc']) {
    const result = parseItemsLimit(missing);
    assert.equal(result.ok, false, `expected fail-loud error for ${String(missing)}`);
    assert.equal(result.status, 400);
    assert.equal('limit' in result, false);
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
});
