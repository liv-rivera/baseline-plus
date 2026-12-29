// What a rough day does to the week. The person sees each suggestion and saves it or doesn't.
//
// Rules, tested over every combination in week.test.ts:
// - The week only gets lighter. Nothing is added, made longer or moved to another day.
// - Today's options are the workout swaps, with rest always among them (features/swaps/swaps.ts).
// - Only the next two days are looked at, because setbacks can show up a day or two after effort.
//   Later workouts stay as they are.
// - Tiredness, wheezing or a headache with something else, three things at once, or ME/CFS or Long
//   COVID in About you: the next two days are easy and half as long.
// - After a crash the next two days are rest (NICE NG206).
// - Dizziness, sore joints, wheezing or a headache alone: hard workouts become easy ones, three
//   quarters as long. Easy ones stay.
// - Heat or stomach trouble alone is about today, so the next days stay.
//
// How far each one goes is our own pick. No clinician has reviewed any of it (docs/testflight.md).
import { addDays } from '../../lib/dates.ts';
import type { Lighter, PlannedWorkout } from '../../lib/types.ts';
import { findSwaps, TROUBLES, type Activity, type Trouble } from '../swaps/swaps.ts';
import { asItIs, isRest } from './week.ts';

export const REST: Lighter = { title: 'Rest', minutes: 0 };

export const DAYS_AFTER = 2;

const EASY: Record<Activity, string> = {
  run: 'Easy run',
  ride: 'Easy, flat ride',
  walk: 'Slow, flat walk',
  swim: 'Easy swim',
  strength: 'Lighter strength',
  yoga: 'Slower yoga',
};

export type TodayOption = Lighter & { how: string };

/** What today's workout could be instead. The closest to the plan first, and rest last. */
export function todayOptions(workout: PlannedWorkout, troubles: Trouble[], crashProne: boolean): TodayOption[] {
  const found = findSwaps(workout.activity, workout.minutes, troubles, crashProne);
  if (!found) return [];
  return [
    ...found.swaps.map(({ title, how, minutes }) => ({ title, how, minutes })),
    { ...REST, how: found.rest.text },
  ];
}

/** What the days after ask for, from the most careful to the least. */
type Care = 'rest' | 'half' | 'easier' | 'none';

export function careAfter(troubles: Trouble[], crashProne: boolean): Care {
  if (!troubles.length) return 'none';
  if (troubles.includes('crash')) return 'rest';
  const halves = TROUBLES.filter(({ id, length }) => length === 'half' && troubles.includes(id)).length;
  if (crashProne || troubles.includes('tired') || halves > 1 || troubles.length > 2) return 'half';
  return troubles.every((id) => id === 'heat' || id === 'stomach') ? 'none' : 'easier';
}

const cut = (minutes: number, share: number) => Math.max(5, Math.floor((minutes * share) / 5) * 5);

export type Suggestion = { workout: PlannedWorkout; lighter: Lighter };

/** Lighter versions of the workouts in the next two days. Ones that wouldn't change are left out. */
export function daysAfter(
  workouts: PlannedWorkout[],
  today: string,
  troubles: Trouble[],
  crashProne: boolean
): Suggestion[] {
  const care = careAfter(troubles, crashProne);
  if (care === 'none') return [];
  const last = addDays(today, DAYS_AFTER);
  return workouts
    .filter((workout) => workout.date > today && workout.date <= last && !workout.done && !isRest(asItIs(workout)))
    .flatMap((workout) => {
      if (care === 'rest') return [{ workout, lighter: REST }];
      // One that's already lighter keeps its title, which may be gentler than the easy version here.
      const { title, minutes } = asItIs(workout);
      const easy = workout.lighter ? title : EASY[workout.activity];
      if (care === 'half') return [{ workout, lighter: { title: easy, minutes: cut(minutes, 1 / 2) } }];
      return workout.hard && !workout.lighter ? [{ workout, lighter: { title: easy, minutes: cut(minutes, 3 / 4) } }] : [];
    });
}
