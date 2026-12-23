import assert from 'node:assert/strict';
import { test } from 'node:test';

import { metricChange } from '../../../../src/lib/checkInPrompts.ts';
import { addDays } from '../../lib/dates.ts';
import type { DayRecord } from '../../lib/types.ts';
import { fittedTicks } from '../details/chart.ts';
import { readings, statusOf, trend, TRENDS, trendWindow, usualOn } from './trends.ts';

const start = '2026-10-01';
const series = (values: (number | null)[]) =>
  values.flatMap((value, i) => (value === null ? [] : [{ date: addDays(start, i), value }]));

const record = (date: string, source: string, restMinutes: number | null): DayRecord => ({
  date,
  source,
  steps: null,
  moveCalories: null,
  restMinutes,
  breatheMinutes: null,
  activities: [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
});

test('rest that was typed in or came from a CSV does not count as sleep', () => {
  const { sleep_duration: sleep } = readings({
    vitals: [],
    metrics: [
      record('2026-12-03', 'oura', 430),
      record('2026-12-01', 'apple_health', 410),
      record('2026-12-02', 'import', 500),
      record('2026-12-04', 'manual', 60),
      record('2026-12-05', 'garmin', null),
      record('2026-12-06', 'demo', 450),
    ],
  });
  assert.deepEqual(sleep, [
    { date: '2026-12-01', value: 410 },
    { date: '2026-12-03', value: 430 },
    { date: '2026-12-06', value: 450 },
  ]);
});

test('days without a reading are left out of a chart, not counted as 0', () => {
  const all = readings({
    metrics: [],
    vitals: [
      { date: '2026-12-01', hrv: 50, restingHeartRate: null },
      { date: '2026-12-02', hrv: null, restingHeartRate: 60, highHeartRateAlerts: 1 },
    ],
  });
  assert.deepEqual(all.hrv, [{ date: '2026-12-01', value: 50 }]);
  assert.deepEqual(all.resting_heart_rate, [{ date: '2026-12-02', value: 60 }]);
});

test('"usual" is the same as the server says on Today, for every day', () => {
  const values = Array.from({ length: 100 }, (_, i) => (i % 5 === 3 || (i > 40 && i < 62) ? null : 50 + ((i * 37) % 23) + i / 9));
  const days = series(values);
  const seen = new Set<string>();
  for (const { date, value } of days) {
    const server = metricChange(days, date);
    const usual = usualOn(days, date);
    const status = statusOf(value, usual);
    seen.add(status);
    if (server.status === 'insufficient') assert.equal(usual, null, date);
    else {
      assert.ok(server.status !== 'missing' && usual);
      assert.deepEqual([status, usual.low, usual.high], [server.status, server.low, server.high], date);
    }
  }
  assert.deepEqual([...seen].sort(), ['above', 'below', 'unknown', 'usual']);
});

test('all charts end on the newest reading of any kind', () => {
  const hrv = [{ date: '2026-12-10', value: 50 }];
  const sleep_duration = [{ date: '2026-12-22', value: 400 }];
  assert.deepEqual(trendWindow({ hrv, resting_heart_rate: [], sleep_duration }, 14), { from: '2026-12-09', to: '2026-12-22' });
  assert.equal(trendWindow({ hrv: [], resting_heart_rate: [], sleep_duration: [] }, 14), null);
});

test('a chart uses earlier days for the usual range but only shows its own', () => {
  const { days, usual } = trend(series(Array.from({ length: 40 }, (_, i) => 50 + (i % 3))), {
    from: addDays(start, 10),
    to: addDays(start, 23),
  });
  assert.equal(days.length, 14);
  assert.equal(usual[0].date, addDays(start, 14));
  assert.equal(usual.length, 10);
});

test('scales fit the readings with two to five round numbers', () => {
  assert.deepEqual(fittedTicks([58, 63], [5, 10]), [55, 60, 65]);
  assert.deepEqual(fittedTicks([60, 60], [5, 10]), [60, 65]);
  for (const { steps } of TRENDS)
    for (const values of [[41.2, 44], [22, 180], [310, 560], [0, 1400]]) {
      const ticks = fittedTicks(values, steps);
      assert.ok(ticks.length >= 2 && ticks.length <= 5, String(ticks));
      assert.ok(ticks[0] <= values[0] && ticks[ticks.length - 1] >= values[1], String(ticks));
    }
});
