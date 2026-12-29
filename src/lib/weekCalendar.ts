// Keeps the weekly plan in step with a calendar on the person's iPhone. The phone reads the
// calendar (mobile/src/features/calendar/) and sends every workout from today on.

import { isPlanDate, parseWorkout, WEEK_LIMITS, type WorkoutDetails } from "./weekPlan";

/** How far ahead the phone reads, today included. The same as DAYS_READ in the app. */
export const CALENDAR_DAYS = 28;
const MAX_ENTRIES = CALENDAR_DAYS * WEEK_LIMITS.perDay;
const MAX_EVENT_ID = 200;

export type CalendarEntry = WorkoutDetails & { event: string };

/** A planned workout that came from the calendar. */
export type LinkedWorkout = WorkoutDetails & { id: string; event: string; seen: string; done: boolean };

export interface CalendarChanges {
  add: CalendarEntry[];
  update: { id: string; event: string; seen: string; workout: WorkoutDetails }[];
  remove: string[];
}

export function parseCalendar(
  body: Record<string, unknown>,
): { today: string; entries: CalendarEntry[] } | { error: string } {
  const { today, workouts } = body;
  if (!isPlanDate(today)) return { error: "Send today as YYYY-MM-DD." };
  if (!Array.isArray(workouts) || workouts.length > MAX_ENTRIES) return { error: "Send the calendar's workouts." };
  const entries: CalendarEntry[] = [];
  const events = new Set<string>();
  for (const item of workouts as unknown[]) {
    if (typeof item !== "object" || item === null) return { error: "One of the workouts couldn't be read." };
    const { event, ...details } = item as Record<string, unknown>;
    if (typeof event !== "string" || !event || event.length > MAX_EVENT_ID || events.has(event))
      return { error: "Each workout needs its own event." };
    const parsed = parseWorkout(details);
    if ("error" in parsed) return parsed;
    if (parsed.workout.date < today) return { error: "Send workouts from today on." };
    events.add(event);
    entries.push({ event, ...parsed.workout });
  }
  return { today, entries };
}

/** What a calendar entry says, without the kind and effort, which the app guessed from its title. */
export const seenIn = ({ date, minutes, name }: WorkoutDetails) => `${date} ${minutes} ${name}`;

/**
 * What to change so the plan matches the calendar. What the person changed in the app wins until
 * the entry itself changes. A workout that's done, or was before today, is never touched.
 */
export function matchCalendar(rows: LinkedWorkout[], entries: CalendarEntry[], today: string): CalendarChanges {
  const pairs = new Map<CalendarEntry, LinkedWorkout>();
  const free = new Set(rows);
  const pair = (entry: CalendarEntry, row: LinkedWorkout | undefined) => {
    if (!row) return;
    pairs.set(entry, row);
    free.delete(row);
  };
  for (const entry of entries) pair(entry, rows.find(({ event }) => event === entry.event));
  // iOS can give an entry a new id. The same day, title and length is the same workout.
  for (const entry of entries)
    if (!pairs.has(entry)) pair(entry, [...free].find(({ seen }) => seen === seenIn(entry)));

  const changes: CalendarChanges = { add: [], update: [], remove: [] };
  for (const entry of entries) {
    const row = pairs.get(entry);
    if (!row) {
      changes.add.push(entry);
      continue;
    }
    const { event, ...said } = entry;
    const seen = seenIn(said);
    if (row.event === event && row.seen === seen) continue;
    const { date, activity, name, minutes, hard } = row;
    const kept = { date, activity, name, minutes, hard };
    const renamed = said.name !== row.seen.split(" ").slice(2).join(" ");
    changes.update.push({
      id: row.id,
      event,
      seen,
      workout: row.done || row.seen === seen ? kept : renamed ? said : { ...said, activity, hard },
    });
  }
  for (const row of free) if (row.date >= today && !row.done) changes.remove.push(row.id);
  return changes;
}
