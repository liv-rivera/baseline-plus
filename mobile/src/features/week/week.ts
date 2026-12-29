import { addDays, monthDay } from '../../lib/dates.ts';
import type { PlannedWorkout } from '../../lib/types.ts';
import { ACTIVITIES } from '../swaps/swaps.ts';

/** The Monday of the week `day` is in. */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** The seven days from `monday`. */
export const daysFrom = (monday: string) => Array.from({ length: 7 }, (_, n) => addDays(monday, n));

/** "Dec 28 to Jan 3" */
export const weekLabel = (monday: string) => `${monthDay(monday)} to ${monthDay(addDays(monday, 6))}`;

/** Their name for it, or the activity's. */
export const workoutTitle = ({ name, activity }: Pick<PlannedWorkout, 'name' | 'activity'>) =>
  name || (ACTIVITIES.find(({ id }) => id === activity)?.label ?? 'Workout');

/** What it is now: the lighter version when there is one. */
export const asItIs = (workout: PlannedWorkout) =>
  workout.lighter ?? { title: workoutTitle(workout), minutes: workout.minutes };

export const isRest = ({ minutes }: { minutes: number }) => minutes === 0;

/** Still to do on `day`: not done, and not swapped for rest. */
export const stillToDo = (workouts: PlannedWorkout[], day: string) =>
  workouts.filter((workout) => workout.date === day && !workout.done && !isRest(asItIs(workout)));
