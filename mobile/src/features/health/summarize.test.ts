import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  deviceLabel,
  firstDay,
  IPHONE,
  summarize,
  WATCH,
  workoutName,
  type HealthSamples,
} from './summarize.ts';

// No zone on these, so they're local times wherever the tests run.
const at = (day: number, time: string) => new Date(`2026-12-${String(day).padStart(2, '0')}T${time}`);
const span = (start: Date, end: Date, device = WATCH) => ({ start, end, device });
const none: HealthSamples = {
  steps: [],
  energy: [],
  asleep: [],
  mindful: [],
  hrv: [],
  restingHeartRate: [],
  highHeartRate: [],
  workouts: [],
};
const run = (samples: Partial<HealthSamples>, from = '2026-12-01', to = '2026-12-31') =>
  summarize({ ...none, ...samples }, from, to);

test('puts daily totals on their local day and leaves the rest blank', () => {
  const { days } = run({
    steps: [{ start: at(10, '00:00'), value: 8123.4 }],
    energy: [
      { start: at(10, '00:00'), value: 410.6 },
      { start: at(9, '00:00'), value: 300 },
    ],
  });
  assert.deepEqual(days, [
    { date: '2026-12-09', steps: null, moveCalories: 300, restMinutes: null, breatheMinutes: null },
    { date: '2026-12-10', steps: 8123, moveCalories: 411, restMinutes: null, breatheMinutes: null },
  ]);
});

test('credits a night to the day of waking, without counting overlaps twice', () => {
  const { days } = run({
    asleep: [
      span(at(9, '23:00'), at(10, '03:00')),
      span(at(10, '02:00'), at(10, '04:00')),
      span(at(10, '04:30'), at(10, '06:30')),
      // The iPhone's guess at the same night loses to the Watch.
      span(at(9, '22:00'), at(10, '08:00'), IPHONE),
      // An afternoon nap counts toward the same day.
      span(at(10, '14:00'), at(10, '14:30')),
    ],
  });
  assert.deepEqual(
    days.map((day) => [day.date, day.restMinutes]),
    [['2026-12-10', 5 * 60 + 120 + 30]]
  );
});

test('uses the app that recorded the most when no Apple device did', () => {
  const { days } = run({
    asleep: [
      span(at(9, '23:00'), at(10, '05:00'), 'AutoSleep'),
      span(at(9, '23:00'), at(10, '06:00'), 'Oura'),
    ],
  });
  assert.equal(days[0].restMinutes, 420);
});

test('leaves out days outside the range, including the night before it', () => {
  const batch = run(
    {
      asleep: [span(at(8, '23:00'), at(9, '06:00')), span(at(9, '23:00'), at(10, '06:00'))],
      restingHeartRate: [{ start: at(9, '08:00'), value: 60, device: WATCH }],
    },
    '2026-12-10',
    '2026-12-10'
  );
  assert.deepEqual(batch.days.map((day) => day.date), ['2026-12-10']);
  assert.deepEqual(batch.vitals, []);
});

test('averages heart readings from the preferred device and skips glitches', () => {
  const { vitals } = run({
    hrv: [
      { start: at(10, '02:00'), value: 40, device: WATCH },
      { start: at(10, '04:00'), value: 45.5, device: WATCH },
      { start: at(10, '05:00'), value: 900, device: WATCH },
      { start: at(10, '06:00'), value: 90, device: 'Strap' },
    ],
    restingHeartRate: [{ start: at(11, '08:00'), value: 58, device: WATCH }],
    highHeartRate: [at(11, '10:00'), at(11, '12:00')],
  });
  assert.deepEqual(vitals, [
    { date: '2026-12-10', hrv: 42.8, restingHeartRate: null },
    { date: '2026-12-11', hrv: null, restingHeartRate: 58, highHeartRateAlerts: 2 },
  ]);
});

test('adds up mindful sessions from different apps', () => {
  const { days } = run({
    mindful: [
      span(at(10, '07:00'), at(10, '07:10'), 'Calm'),
      span(at(10, '07:05'), at(10, '07:15')),
      span(at(10, '20:00'), at(10, '20:05')),
    ],
  });
  assert.equal(days[0].breatheMinutes, 20);
});

test("keeps the Watch's copy of a workout, with the time paused left out", () => {
  const start = new Date(at(10, '07:00').getTime() + 456);
  const { workouts } = run({
    workouts: [
      { ...span(at(10, '07:00'), at(10, '08:00'), 'Strava'), type: 'running', seconds: 3600 },
      { ...span(start, at(10, '08:00')), type: 'running', seconds: 50 * 60, meters: 8046.7, heartRate: 151.26 },
      { ...span(at(10, '18:00'), at(10, '18:30')), type: 'yoga', seconds: 0, meters: 0, heartRate: 400 },
      { ...span(at(10, '19:00'), at(10, '19:00:10')), type: 'walking', seconds: 10 },
    ],
  });
  assert.deepEqual(workouts, [
    { date: '2026-12-10', startedAt: at(10, '07:00').toISOString(), name: 'Run', minutes: 50, distanceMeters: 8047, averageHeartRate: 151.3 },
    { date: '2026-12-10', startedAt: at(10, '18:00').toISOString(), name: 'Yoga', minutes: 30 },
  ]);
});

test('names workouts the way the website does', () => {
  assert.equal(workoutName('traditionalStrengthTraining'), 'Strength training');
  assert.equal(workoutName('stairClimbing'), 'Stair climbing');
  assert.equal(workoutName('highIntensityIntervalTraining'), 'HIIT');
  assert.equal(workoutName(''), 'Workout');
});

test('recognises Apple devices by product, model or name', () => {
  assert.equal(deviceLabel('Sam’s band', 'Watch6,2'), WATCH);
  assert.equal(deviceLabel('Health', 'iPhone17,3'), IPHONE);
  assert.equal(deviceLabel('Health', undefined, 'Watch'), WATCH);
  assert.equal(deviceLabel('Oura'), 'Oura');
});

test('counts the last day in a range', () => {
  assert.equal(firstDay('2026-12-10', 1), '2026-12-10');
  assert.equal(firstDay('2026-03-10', 90), '2025-12-11');
});
