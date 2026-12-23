import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchingRange, readAmount } from './amount.ts';

test('reads typed amounts, with a comma or an unfinished decimal', () => {
  assert.equal(readAmount('40', 1000), 40);
  assert.equal(readAmount(' 1,5 ', 1000), 1.5);
  assert.equal(readAmount('2.', 1000), 2);
  assert.equal(readAmount('', 1000), null);
  for (const bad of ['-1', '1.234', 'lots', '1001']) assert.equal(readAmount(bad, 1000), undefined);
});

test('matches an exact amount to its range', () => {
  const oz = [0, 32, 64, 96].map((from) => ({ from, label: String(from) }));
  assert.deepEqual([0, 31.99, 32, 40, 64, 95, 96, 300].map((n) => matchingRange(oz, n)), [1, 1, 2, 2, 3, 3, 4, 4]);
});
