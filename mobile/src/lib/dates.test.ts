import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dayName, localDay, longDay } from './dates.ts';

test('uses the phone’s own date, not the UTC one', () => {
  assert.equal(localDay(new Date(2026, 11, 21, 23, 30)), '2026-12-21');
  assert.equal(localDay(new Date(2026, 0, 5, 0, 5)), '2026-01-05');
});

test('steps over months, years and leap days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
});

test('names recent days', () => {
  assert.equal(dayName('2026-12-21', '2026-12-21'), 'Today');
  assert.equal(dayName('2026-12-20', '2026-12-21'), 'Yesterday');
  assert.equal(dayName('2026-12-18', '2026-12-21'), 'Fri, Dec 18');
  assert.equal(longDay('2026-12-21'), 'Monday, December 21');
});
