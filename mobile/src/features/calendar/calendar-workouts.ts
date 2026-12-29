// Turns calendar entries into planned workouts. Tested in calendar-workouts.test.ts.
//
// Only what's returned here leaves the phone: a title, a day, a length, and the kind and effort
// guessed from the title. Times, places, notes and guests are never sent.

import { addDays, localDay } from '../../lib/dates.ts';
import type { WorkoutDetails } from '../../lib/types.ts';

/** How far ahead to read, today included. The same as CALENDAR_DAYS in src/lib/weekCalendar.ts. */
export const DAYS_READ = 28;
/** The server's limits (WEEK_LIMITS in src/lib/weekPlan.ts). */
const LIMITS = { perDay: 6, name: 60, minMinutes: 5, maxMinutes: 600 };
/** For an entry that says nothing about its length. */
export const USUAL_MINUTES = 30;

type Activity = WorkoutDetails['activity'];
/** What a title means: a kind of workout, or not a workout at all. */
export type Kind = Activity | 'skip';
/** What the person said a title is, by `titleKey`. */
export type Kinds = Record<string, Kind>;

export type CalendarEvent = {
  id: string;
  title: string | null;
  start: Date;
  end: Date;
  allDay: boolean;
  /** Which one of a repeating entry this is. */
  occurrence: string | null;
};

export type CalendarWorkout = WorkoutDetails & { event: string };

const WORDS: [Kind, RegExp][] = [
  ['skip', /\b(rest|recovery) day\b|\b(day|days) off\b|^\W*(rest|off)\W*$/],
  ['run', /\b(run|runs|running|jog|jogging|parkrun|marathon|[358]k|10k|fartlek)\b/],
  ['ride', /\b(ride|rides|riding|cycling|bike|biking|spin|spinning|peloton|zwift|mtb)\b/],
  ['walk', /\b(walk|walks|walking|hike|hikes|hiking|stroll|ruck|rucking)\b/],
  ['swim', /\b(swim|swims|swimming|laps|aqua|aquafit)\b/],
  ['yoga', /\b(yoga|pilates|stretch|stretching|mobility|barre)\b/],
  [
    'strength',
    /\b(strength|gym|weights|weightlifting|lift|lifting|kettlebells?|crossfit|hiit|bootcamp|core|(upper|lower|full) body|(leg|push|pull|arm|back|chest) day)\b/,
  ],
];

const HARD =
  /\b(hard|intervals?|tempo|threshold|race|repeats|sprints?|hills?|hilly|long|speed|fartlek|vo2|hiit|crossfit|bootcamp|marathon|parkrun|heavy)\b/;

/** One space between words, as it's shown and sent. */
const tidy = (title: string | null) => (title ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.name).trim();

export const titleKey = (title: string) => title.toLowerCase();

/** What the title is about, or null when it doesn't say. The first word that fits counts: "Run, then yoga" is a run. */
export function kindOf(title: string): Kind | null {
  const found = WORDS.map(([kind, words]) => ({ kind, at: title.toLowerCase().search(words) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  return found.find(({ kind }) => kind === 'skip')?.kind ?? found[0]?.kind ?? null;
}

/** A length written in the title, such as "45 min" or "1h30". */
export function minutesIn(title: string): number | null {
  const text = title.toLowerCase();
  const hours = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?:\s*(\d{1,2}))?(?![a-z])/.exec(text);
  const minutes = /(\d{1,3})\s*-?\s*(?:minutes?|mins?)\b/.exec(text);
  if (!hours && !minutes) return null;
  return Math.round(Number(hours?.[1] ?? 0) * 60) + Number(minutes?.[1] ?? hours?.[2] ?? 0);
}

const HOUR = 60 * 60 * 1000;

function lengthOf({ start, end, allDay }: CalendarEvent, title: string) {
  const timed = allDay ? 0 : Math.round((end.getTime() - start.getTime()) / 60_000);
  const minutes = timed > 0 ? timed : (minutesIn(title) ?? USUAL_MINUTES);
  return Math.min(LIMITS.maxMinutes, Math.max(LIMITS.minMinutes, minutes));
}

/** `unknown` are titles that don't say what kind of workout they are, for the person to say. */
export function readCalendar(
  events: CalendarEvent[],
  kinds: Kinds,
  today: string
): { workouts: CalendarWorkout[]; unknown: string[] } {
  const last = addDays(today, DAYS_READ - 1);
  const workouts: CalendarWorkout[] = [];
  const unknown = new Set<string>();
  const seen = new Set<string>();
  const perDay = new Map<string, number>();
  for (const event of [...events].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const date = localDay(event.start);
    if (date < today || date > last) continue;
    // Something that goes on for days, such as a training camp, isn't one workout.
    if (event.end.getTime() - event.start.getTime() > 26 * HOUR) continue;
    const name = tidy(event.title);
    if (!name) continue;
    const kind = kinds[titleKey(name)] ?? kindOf(name);
    if (!kind) unknown.add(name);
    if (!kind || kind === 'skip') continue;
    const id = event.occurrence ? `${event.id} ${event.occurrence}` : event.id;
    const count = perDay.get(date) ?? 0;
    if (seen.has(id) || count >= LIMITS.perDay) continue;
    seen.add(id);
    perDay.set(date, count + 1);
    workouts.push({
      event: id,
      date,
      activity: kind,
      name,
      minutes: lengthOf(event, name),
      hard: HARD.test(name.toLowerCase()),
    });
  }
  return { workouts, unknown: [...unknown] };
}

/** Calendars whose name says they hold workouts, to have them ticked the first time. */
export const looksLikeFitness = (name: string) =>
  /\b(fitness|workouts?|training|exercise|gym|running|cycling|runna|final surge|trainingpeaks|strava)\b/i.test(name);
