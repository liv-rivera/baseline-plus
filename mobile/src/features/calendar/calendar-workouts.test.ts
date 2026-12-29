import assert from 'node:assert/strict';
import { test } from 'node:test';

import { kindOf, looksLikeFitness, minutesIn, readCalendar, type CalendarEvent } from './calendar-workouts.ts';

const TODAY = '2026-12-29';
const entry = (title: string | null, day = TODAY, change: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: `${title} ${day}`,
  title,
  start: new Date(`${day}T07:00:00`),
  end: new Date(`${day}T07:45:00`),
  allDay: false,
  occurrence: null,
  ...change,
});
const allDay = (day = TODAY) => ({
  start: new Date(`${day}T00:00:00`),
  end: new Date(`${day}T23:59:59`),
  allDay: true,
});

test('knows a workout by its title', () => {
  const titles: Record<string, string | null> = {
    'Long Run': 'run',
    'Easy 5K': 'run',
    'Run, then yoga': 'run',
    'Treadmill walk': 'walk',
    'Peloton with Sam': 'ride',
    'Pool swim': 'swim',
    Pilates: 'yoga',
    'Strength for runners': 'strength',
    'Leg day': 'strength',
    'Rest day': 'skip',
    REST: 'skip',
    'Rest day, or an easy walk': 'skip',
    'Dentist': null,
    'Brunch': null,
    'Rowing': null,
  };
  for (const [title, kind] of Object.entries(titles)) assert.equal(kindOf(title), kind, title);
});

test('reads a length from a title, and leaves distances alone', () => {
  assert.equal(minutesIn('Run 45 min'), 45);
  assert.equal(minutesIn('Ride 1h30'), 90);
  assert.equal(minutesIn('Ride 1 hour 15 min'), 75);
  assert.equal(minutesIn('Ride 1.5 hrs'), 90);
  assert.equal(minutesIn('6 x 400m, 2 hills, 10k'), null);
});

test('takes the length from the entry, then its title, then the usual', () => {
  const length = (event: CalendarEvent) => readCalendar([event], {}, TODAY).workouts[0].minutes;
  assert.equal(length(entry('Run 20 min')), 45);
  assert.equal(length(entry('Run 20 min', TODAY, allDay())), 20);
  assert.equal(length(entry('Run', TODAY, allDay())), 30);
  assert.equal(length(entry('Run', TODAY, { end: new Date(`${TODAY}T07:00:00`) })), 30);
  assert.equal(length(entry('Run', TODAY, { end: new Date(`${TODAY}T07:01:00`) })), 5);
  assert.equal(length(entry('Hike', TODAY, { end: new Date(`${TODAY}T20:00:00`) })), 600);
});

test('sends a title, day and length, and nothing else about the entry', () => {
  const secret = { ...entry('  Hill   repeats run '), location: 'Home', notes: 'POTS is bad' };
  assert.deepEqual(readCalendar([secret], {}, TODAY).workouts, [
    { event: secret.id, date: TODAY, activity: 'run', name: 'Hill repeats run', minutes: 45, hard: true },
  ]);
});

test('keeps to the next four weeks, and skips what goes on for days', () => {
  const dates = ['2026-12-28', TODAY, '2027-01-25', '2027-01-26'];
  const found = readCalendar(dates.map((day) => entry('Run', day)), {}, TODAY).workouts;
  assert.deepEqual(found.map(({ date }) => date), [TODAY, '2027-01-25']);
  const camp = entry('Running camp', TODAY, { ...allDay(), end: new Date('2026-12-31T23:59:59') });
  assert.deepEqual(readCalendar([camp, entry(null), entry(' ')], {}, TODAY), { workouts: [], unknown: [] });
});

test('asks about a title it does not know, and remembers the answer whatever the capitals', () => {
  const events = [entry('Rowing'), entry('Rowing', '2026-12-31'), entry('Team dinner')];
  assert.deepEqual(readCalendar(events, {}, TODAY), { workouts: [], unknown: ['Rowing', 'Team dinner'] });
  const { workouts, unknown } = readCalendar([...events, entry('ROWING', '2027-01-02')], { rowing: 'strength', 'team dinner': 'skip' }, TODAY);
  assert.deepEqual(workouts.map(({ activity }) => activity), ['strength', 'strength', 'strength']);
  assert.deepEqual(unknown, []);
  // An answer wins over the guess.
  assert.equal(readCalendar([entry('Run errands')], { 'run errands': 'skip' }, TODAY).workouts.length, 0);
});

test('tells repeats apart, and keeps a day to what the server takes', () => {
  const repeats = ['2026-12-29', '2027-01-05'].map((day) => entry('Yoga', day, { id: 'one', occurrence: day }));
  assert.deepEqual(readCalendar(repeats, {}, TODAY).workouts.map(({ event }) => event), ['one 2026-12-29', 'one 2027-01-05']);
  const same = [entry('Yoga'), entry('Yoga')];
  assert.equal(readCalendar(same, {}, TODAY).workouts.length, 1);
  const busy = Array.from({ length: 9 }, (_, n) => entry('Yoga', TODAY, { id: `${n}` }));
  assert.equal(readCalendar(busy, {}, TODAY).workouts.length, 6);
});

test('marks the demanding ones as hard', () => {
  const hard = (title: string) => readCalendar([entry(title)], {}, TODAY).workouts[0].hard;
  for (const title of ['Tempo run', 'Long run', 'Hilly ride', 'HIIT']) assert.equal(hard(title), true, title);
  for (const title of ['Easy run', 'Yoga', 'Recovery ride']) assert.equal(hard(title), false, title);
});

test('ticks a fitness calendar the first time', () => {
  for (const name of ['Fitness', 'My Workouts', 'Runna']) assert.ok(looksLikeFitness(name), name);
  for (const name of ['Home', 'Work', 'US Holidays']) assert.ok(!looksLikeFitness(name), name);
});
