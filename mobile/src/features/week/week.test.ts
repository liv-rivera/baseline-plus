import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PlannedWorkout } from '../../lib/types.ts';
import { TROUBLES, type Trouble } from '../swaps/swaps.ts';
import { careAfter, daysAfter, todayOptions } from './lighter.ts';
import { asItIs, daysFrom, mondayOf, stillToDo, weekLabel, workoutTitle } from './week.ts';

const TODAY = '2026-12-30';
const plan = (date: string, change: Partial<PlannedWorkout> = {}): PlannedWorkout => ({
  id: `${date}-${change.activity ?? 'run'}`,
  date,
  activity: 'run',
  name: '',
  minutes: 60,
  hard: false,
  done: false,
  calendar: false,
  lighter: null,
  ...change,
});

/** Every set of things that could be bothering someone. */
const everySet = TROUBLES.reduce<Trouble[][]>((sets, { id }) => [...sets, ...sets.map((set) => [...set, id])], [[]]);

test('weeks run Monday to Sunday, also across a new year', () => {
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(mondayOf('2027-01-03'), '2026-12-28');
  assert.equal(mondayOf('2027-01-04'), '2027-01-04');
  assert.deepEqual(daysFrom('2026-12-28').slice(3, 5), ['2026-12-31', '2027-01-01']);
  assert.equal(weekLabel('2026-12-28'), 'Dec 28 to Jan 3');
});

test('names a workout and what it is now', () => {
  assert.equal(workoutTitle(plan(TODAY)), 'Run');
  assert.deepEqual(asItIs(plan(TODAY, { name: 'Long run' })), { title: 'Long run', minutes: 60 });
  const week = [plan(TODAY), plan(TODAY, { done: true }), plan(TODAY, { lighter: { title: 'Rest', minutes: 0 } })];
  assert.equal(stillToDo(week, TODAY).length, 1);
});

test('the week only gets lighter, whatever is picked', () => {
  const lengths = [5, 7, 15, 45, 75, 600];
  for (const troubles of everySet)
    for (const crashProne of [false, true])
      for (const activity of ['run', 'ride', 'walk', 'swim', 'strength', 'yoga'] as const)
        for (const minutes of lengths)
          for (const hard of [false, true]) {
            const lighter = { title: 'Chair yoga', minutes: 5 };
            const days = ['2026-12-29', TODAY, '2026-12-31', '2027-01-01', '2027-01-02'];
            const week = days.flatMap((day) => [
              plan(day, { activity, minutes, hard }),
              plan(day, { id: `${day}-lighter`, activity, minutes, hard, lighter }),
            ]);
            const options = todayOptions(week[2], troubles, crashProne);
            assert.ok(options.every((option) => option.minutes <= minutes));
            if (troubles.length) assert.equal(options.at(-1)?.title, 'Rest');
            for (const { workout, lighter: next } of daysAfter(week, TODAY, troubles, crashProne)) {
              assert.ok(next.minutes <= asItIs(workout).minutes, `${troubles} ${minutes}`);
              assert.ok(workout.date > TODAY && workout.date <= '2027-01-01', 'only the next two days');
              if (workout.lighter && next.minutes) assert.equal(next.title, lighter.title);
            }
          }
});

test('picking more never makes the days after harder', () => {
  const order = ['none', 'easier', 'half', 'rest'];
  for (const troubles of everySet)
    for (const { id } of TROUBLES)
      if (!troubles.includes(id))
        assert.ok(
          order.indexOf(careAfter([...troubles, id], false)) >= order.indexOf(careAfter(troubles, false)),
          `${troubles} + ${id}`
        );
});

test('goes as far as the reason asks', () => {
  const week = [
    plan('2026-12-31', { activity: 'ride', name: 'Hilly ride', hard: true }),
    plan('2027-01-01', { activity: 'yoga', minutes: 40 }),
  ];
  const after = (troubles: Trouble[], crashProne = false) =>
    daysAfter(week, TODAY, troubles, crashProne).map(({ lighter }) => [lighter.title, lighter.minutes]);
  assert.deepEqual(after([]), []);
  assert.deepEqual(after(['heat']), []);
  assert.deepEqual(after(['dizzy']), [['Easy, flat ride', 45]]);
  assert.deepEqual(after(['tired']), [['Easy, flat ride', 30], ['Slower yoga', 20]]);
  assert.deepEqual(after(['heat'], true), [['Easy, flat ride', 30], ['Slower yoga', 20]]);
  assert.deepEqual(after(['crash']), [['Rest', 0], ['Rest', 0]]);
});

test('offers only rest today after a crash', () => {
  assert.deepEqual(todayOptions(plan(TODAY), ['crash', 'heat'], false).map(({ title }) => title), ['Rest']);
});
