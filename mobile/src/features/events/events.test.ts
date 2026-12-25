import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { EventPlan } from '../../lib/types.ts';
import { clockTime, countdown, nextEvent, planLines, splitEvents } from './events.ts';

const event = (date: string, outcome: string | null = null): EventPlan => ({
  id: date,
  name: date,
  date,
  startTime: null,
  place: '',
  plan: {},
  outcome,
  nextTime: '',
});

test('counts down by calendar day, also across a clock change and a new year', () => {
  assert.equal(countdown('2027-03-14', '2027-03-14'), 'Today');
  assert.equal(countdown('2027-03-15', '2027-03-14'), 'Tomorrow');
  assert.equal(countdown('2027-01-02', '2026-12-28'), 'In 5 days');
  assert.equal(countdown('2027-03-13', '2027-03-14'), null);
});

test('keeps today among the events ahead and puts the latest past one first', () => {
  const events = ['2027-04-01', '2027-04-20', '2027-05-01', '2027-05-09'].map((date) => event(date));
  const { ahead, past } = splitEvents(events, '2027-05-01');
  assert.deepEqual(ahead.map(({ id }) => id), ['2027-05-01', '2027-05-09']);
  assert.deepEqual(past.map(({ id }) => id), ['2027-04-20', '2027-04-01']);
});

test('shows the next event on Today for a week, unless it has been answered', () => {
  const events = [event('2027-04-30'), event('2027-05-02', 'sat_out'), event('2027-05-08'), event('2027-05-09')];
  assert.equal(nextEvent(events, '2027-05-01')?.id, '2027-05-08');
  assert.equal(nextEvent(events, '2027-04-30')?.id, '2027-04-30');
  assert.equal(nextEvent([event('2027-05-09')], '2027-05-01'), null);
});

test('reads lines and times', () => {
  assert.deepEqual(planLines(' Ice vest \n\n Shade '), ['Ice vest', 'Shade']);
  assert.deepEqual(planLines(undefined), []);
  assert.deepEqual(['00:05', '08:30', '12:00', '23:59'].map(clockTime), ['12:05 AM', '8:30 AM', '12:00 PM', '11:59 PM']);
});
