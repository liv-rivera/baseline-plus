// The weekly plan: the workouts someone means to do. Baseline+ never adds one or makes one longer.
// On a rough day the app offers lighter versions (mobile/src/features/week/lighter.ts), and the
// person picks which to save. The original stays, so it can always be brought back.

/** The same ids as ACTIVITIES in mobile/src/features/swaps/swaps.ts. They're stored: keep them. */
export const WORKOUT_ACTIVITIES = ["run", "ride", "walk", "swim", "strength", "yoga"] as const;

export const WEEK_LIMITS = { name: 60, title: 80, minMinutes: 5, maxMinutes: 600, perDay: 6, changes: 50 } as const;

/** Two weeks, so the days after a Sunday are there too. */
export const DAYS_SENT = 14;

export interface WorkoutDetails {
  date: string;
  activity: (typeof WORKOUT_ACTIVITIES)[number];
  /** Their own name for it, or empty. */
  name: string;
  minutes: number;
  hard: boolean;
}

/** What they'll do instead. 0 minutes is rest. */
export interface Lighter {
  title: string;
  minutes: number;
}

/** `calendar` says it came from a calendar on their iPhone. */
export type PlannedWorkout = { id: string; done: boolean; calendar: boolean; lighter: Lighter | null } & WorkoutDetails;

/** `lighter: null` brings the original back. What's left out stays as it is. */
export interface WorkoutChange {
  id: string;
  lighter?: Lighter | null;
  done?: boolean;
}

/** A real calendar date in this century. */
export function isPlanDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export const isId = (id: unknown): id is string =>
  typeof id === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);

const isWhole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export function parseWorkout(body: Record<string, unknown>): { workout: WorkoutDetails } | { error: string } {
  const { date, activity, name, minutes, hard } = body;
  if (!isPlanDate(date)) return { error: "Pick a day." };
  const known = WORKOUT_ACTIVITIES.find((id) => id === activity);
  if (!known) return { error: "Pick a workout." };
  if (typeof name !== "string" || typeof hard !== "boolean") return { error: "Send the workout's name and hard." };
  if (name.trim().length > WEEK_LIMITS.name) return { error: `Keep the name under ${WEEK_LIMITS.name} characters.` };
  if (!isWhole(minutes, WEEK_LIMITS.minMinutes, WEEK_LIMITS.maxMinutes))
    return { error: `Give the length in minutes, from ${WEEK_LIMITS.minMinutes} to ${WEEK_LIMITS.maxMinutes}.` };
  return { workout: { date, activity: known, name: name.trim(), minutes, hard } };
}

export function parseChanges(body: Record<string, unknown>): { changes: WorkoutChange[] } | { error: string } {
  const error = { error: "Send changes, each with an id and lighter or done." };
  const list = body.changes;
  if (!Array.isArray(list) || !list.length || list.length > WEEK_LIMITS.changes) return error;
  const changes: WorkoutChange[] = [];
  for (const item of list as unknown[]) {
    if (typeof item !== "object" || item === null) return error;
    const { id, lighter, done } = item as Record<string, unknown>;
    if (!isId(id) || (lighter === undefined && done === undefined)) return error;
    if (changes.some((other) => other.id === id)) return error;
    const change: WorkoutChange = { id };
    if (done !== undefined) {
      if (typeof done !== "boolean") return error;
      change.done = done;
    }
    if (lighter === null) change.lighter = null;
    else if (lighter !== undefined) {
      const { title, minutes } = lighter as Record<string, unknown>;
      if (typeof title !== "string" || !title.trim() || title.trim().length > WEEK_LIMITS.title) return error;
      if (!isWhole(minutes, 0, WEEK_LIMITS.maxMinutes)) return error;
      change.lighter = { title: title.trim(), minutes };
    }
    changes.push(change);
  }
  return { changes };
}
