import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DayRecord } from '../../lib/types.ts';
import { minuteTick, numberTick, runs, scaleTicks, smoothPath } from './chart.ts';
import { detailDays, median } from './metrics.ts';

const day = (date: string, changes: Partial<DayRecord> = {}): DayRecord => ({
  date,
  source: 'apple_health',
  steps: null,
  moveCalories: null,
  restMinutes: null,
  breatheMinutes: null,
  activities: [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
  ...changes,
});

test('a page leaves out days its metric is missing from, but keeps a recorded zero', () => {
  const page = detailDays(
    [
      day('2026-12-22', { steps: 5000 }),
      day('2026-12-20', { steps: 0 }),
      day('2026-12-21', { restMinutes: 400 }),
      day('2026-12-01', { steps: 9000 }),
    ],
    'steps',
    14
  );
  assert.equal(page?.from, '2026-12-09');
  assert.deepEqual(page?.days.map((d) => [d.date, d.total]), [['2026-12-20', 0], ['2026-12-22', 5000]]);
  assert.equal(detailDays([], 'steps', 14), null);
});

test('lists what made up the day, and says when a CSV had no breakdown', () => {
  const activities = [{ id: 'a', name: 'Easy run', durationMinutes: 40, calories: 320 }];
  const entry = (source: string) =>
    detailDays([day('2026-12-22', { source, moveCalories: 320, activities })], 'move', 14)?.days[0].entries[0];
  assert.deepEqual(entry('manual'), { id: 'a', name: 'Easy run', detail: '40 min', value: 320 });
  assert.equal(entry('import')?.detail, 'Breakdown not included in CSV');
});

test('the middle day ignores one very big day', () => {
  assert.equal(median([4000, 5000, 30000]), 5000);
  assert.equal(median([1, 2, 3, 10]), 2.5);
  assert.equal(median([]), null);
});

test('scales start at 0, cover the biggest day and use round steps', () => {
  assert.deepEqual(scaleTicks(14980), [0, 5000, 10000, 15000]);
  assert.deepEqual(scaleTicks(0), [0, 1]);
  assert.deepEqual(scaleTicks(478, true), [0, 120, 240, 360, 480]);
  for (const max of [1, 7, 95, 556, 2300, 41000]) {
    const ticks = scaleTicks(max);
    assert.ok(ticks.length >= 2 && ticks.length <= 5 && ticks[ticks.length - 1] >= max, String(ticks));
  }
  assert.equal(minuteTick(480), '8 h');
  assert.equal(minuteTick(10), '10 m');
  assert.equal(numberTick(2500), '2.5k');
});

test('the line stops at a day without a record', () => {
  const at = (index: number) => ({ index });
  assert.deepEqual(runs([at(0), at(1), at(3), at(6), at(7)]).map((run) => run.length), [2, 1, 2]);
});

test('the line stays flat between equal days and never overshoots a peak', () => {
  assert.equal(smoothPath([{ x: 0, y: 5 }, { x: 3, y: 5 }]), 'M0,5 C1,5 2,5 3,5');
  const ys = [...smoothPath([{ x: 0, y: 10 }, { x: 3, y: 0 }, { x: 6, y: 10 }]).matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 10);
});
