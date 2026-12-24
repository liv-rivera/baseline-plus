import { findFlares, ownWord, FLARE_RULES, type FlareInput, type FlareResult } from "./flares";
import { addDays } from "./trainingResponse";
import type { ImportedWorkout } from "@/types/metrics";

// Whether heart rate was different at the same pace during a flare. Pure functions, no advice.
//
// The rules:
// - Pace is what's held still. Each workout in a flare is put next to the person's own workouts of
//   the same kind at a similar pace, a similar length and within two months, on days outside a flare.
//   Two months keeps slow changes in fitness out of it.
// - The other way round (pace at the same heart rate) isn't shown. Heart rate varies from day to day
//   on its own, and people go easier in a flare, so matching on it finds a slower pace that isn't real.
// - Flares come from flares.ts, which reads check-ins only. Heart rate plays no part in finding them.
// - The days just after a flare count as neither, and so do days without a check-in or without enough
//   earlier ones to tell.
// - A difference is called clear only if it's bigger than heart rate normally varies and beats luck.
//   The luck check slides the flares along the calendar and compares again, like symptomInsights.ts.
// - It never asks for more workouts in a flare. Having nothing to compare is a fine result.

export const SAME_EFFORT_RULES = {
  windowDays: 365,
  /** Days after a flare that count as neither. */
  settleDays: 3,
  minMinutes: 10,
  /** How far apart two paces can be, as a share. Wider than this, the slower half in a flare gets faster matches. */
  pace: 0.04,
  /** The longer workout can be at most this many times the shorter. */
  length: 2,
  nearbyDays: 60,
  minMatches: 2,
  minWorkouts: 5,
  minFlares: 2,
  /** Smallest difference worth calling clear, in bpm. The research behind it is in research/library.ts. */
  minGap: 3,
  minSlide: 7,
  /** Other calendars needed before the luck check means anything. */
  minSlides: 40,
  /** Stricter than the 1 in 20 used elsewhere: neighboring slides are alike, so there are fewer real ones than it looks. */
  maxLuck: 0.03,
} as const;

/** Kinds of workout where pace says something about effort, and the speeds that are believable, in km/h. */
const KINDS = [
  { label: "Runs", one: "run", pattern: /\b(run|running|jog)/i, speeds: [4, 25] },
  { label: "Rides", one: "ride", pattern: /\b(ride|cycling|bike|biking)/i, speeds: [5, 60] },
  { label: "Walks", one: "walk", pattern: /\bwalk/i, speeds: [1, 9] },
  { label: "Swims", one: "swim", pattern: /\bswim/i, speeds: [0.5, 7] },
] as const;

export type SameEffortWorkout = {
  date: string;
  name: string;
  minutes: number;
  /** Average heart rate in bpm, and the average of the similar workouts on other days. */
  heartRate: number;
  usual: number;
  /** How many similar workouts that is. */
  similar: number;
};

export type SameEffortGroup = {
  label: string;
  /** Average bpm above (or below) similar workouts on other days. */
  gap: number;
  clear: boolean;
  /** The result in words the website and the phone app share. */
  text: string;
  flares: number;
  /** Workouts in a flare that had similar ones to compare with, newest first. */
  workouts: SameEffortWorkout[];
};

/** Kinds of workout with enough to compare. Usually empty: plenty of people don't train in a flare. */
export type SameEffortResult = { groups: SameEffortGroup[] };

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const dayNumber = (date: string) => Date.parse(`${date}T12:00:00Z`) / 86_400_000;

type Entry = { workout: ImportedWorkout; day: number; heartRate: number; speed: number; similar: number[] };
/** The number of the flare a day is in, "other" for a day outside one, or null when it can't be said. */
type DayKind = number | "other" | null;

function entriesOf(workouts: ImportedWorkout[], kind: (typeof KINDS)[number], start: string, end: string): Entry[] {
  const { minMinutes, pace, length, nearbyDays } = SAME_EFFORT_RULES;
  const entries = workouts.flatMap((workout): Entry[] => {
    const { date, name, minutes, distanceMeters, averageHeartRate } = workout;
    if (date < start || date > end || !distanceMeters || !averageHeartRate || minutes < minMinutes || !kind.pattern.test(name)) return [];
    const speed = (distanceMeters / 1000) * (60 / minutes);
    if (speed < kind.speeds[0] || speed > kind.speeds[1]) return [];
    return [{ workout, day: dayNumber(date) - dayNumber(start), heartRate: averageHeartRate, speed, similar: [] }];
  });
  entries.forEach((a, i) => {
    entries.forEach((b, j) => {
      const lengths = a.workout.minutes / b.workout.minutes;
      if (i !== j && Math.abs(a.day - b.day) <= nearbyDays && Math.abs(b.speed / a.speed - 1) <= pace && lengths <= length && lengths >= 1 / length)
        a.similar.push(j);
    });
  });
  return entries;
}

type Compared = { entry: Entry; flare: number; usual: number; similar: number };

/**
 * Every workout in a flare next to its similar ones. With a slide, the flares are moved that many days
 * along the calendar and the real flare days are left out, so only ordinary days are compared.
 */
function compare(entries: Entry[], days: DayKind[], slide = 0): Compared[] {
  const kinds = entries.map((e) => (slide && days[e.day] !== "other" ? null : days[(e.day + slide) % days.length]));
  return entries.flatMap((entry, i) => {
    const flare = kinds[i];
    if (typeof flare !== "number") return [];
    const others = entry.similar.filter((j) => kinds[j] === "other");
    if (others.length < SAME_EFFORT_RULES.minMatches) return [];
    return [{ entry, flare, usual: mean(others.map((j) => entries[j].heartRate)), similar: others.length }];
  });
}

const flaresIn = (compared: Compared[]) => new Set(compared.map((c) => c.flare)).size;
const enough = (compared: Compared[]) => compared.length >= SAME_EFFORT_RULES.minWorkouts && flaresIn(compared) >= SAME_EFFORT_RULES.minFlares;
const gapOf = (compared: Compared[]) => mean(compared.map((c) => c.entry.heartRate - c.usual));

function wording(one: string, gap: number, clear: boolean) {
  const by = Math.round(Math.abs(gap));
  const difference = by === 0 ? "about the same" : `${by} bpm ${gap > 0 ? "higher" : "lower"}`;
  if (clear) return `At a similar pace, your average heart rate on a ${one} was about ${difference} in a flare than on other days.`;
  if (by === 0) return `At a similar pace, your average heart rate on a ${one} was about the same in a flare as on other days.`;
  return `At a similar pace, there was no clear difference in heart rate. It averaged ${difference} in a flare, which could be ordinary day-to-day variation.`;
}

/** `found` can be passed in when the flares are already worked out, because finding them is the slow part. */
export function sameEffort({ workouts = [], ...input }: FlareInput & { workouts?: ImportedWorkout[] }, flares?: FlareResult): SameEffortResult {
  const { windowDays, settleDays, minGap, minSlide, minSlides, maxLuck } = SAME_EFFORT_RULES;
  const { checkIns } = input;
  const dates = checkIns.map((c) => c.date).sort();
  const end = dates.at(-1);
  if (!end || !workouts.length) return { groups: [] };
  const found = flares ?? findFlares(input);
  if (found.status !== "ready" || !found.flares.length) return { groups: [] };

  const earliest = addDays(end, -(windowDays - 1));
  const start = dates.find((d) => d >= earliest)!;
  const length = dayNumber(end) - dayNumber(start) + 1;
  const position = (date: string) => dayNumber(date) - dayNumber(start);

  const days: DayKind[] = new Array(length).fill(null);
  const numbers = dates.map(position);
  for (const checkIn of checkIns) {
    const day = position(checkIn.date);
    if (day < 0) continue;
    const earlier = numbers.filter((n) => n < day && n >= day - FLARE_RULES.usualDays).length;
    if (earlier >= FLARE_RULES.minUsual || ownWord(checkIn) === "no") days[day] = "other";
  }
  found.flares.forEach((flare, i) => {
    const [from, to] = [position(flare.start), position(flare.end)];
    // Nobody knows yet whether the days after the last harder one still belong to it.
    days.fill(null, to + 1, flare.ongoing ? length : to + 1 + settleDays);
    days.fill(i, from, to + 1);
  });

  const kinds = KINDS.flatMap((kind) => {
    const entries = entriesOf(workouts, kind, start, end);
    const compared = compare(entries, days);
    return enough(compared) ? [{ kind, entries, compared, gap: gapOf(compared) }] : [];
  });
  if (!kinds.length) return { groups: [] };

  // Each other calendar is judged by its clearest kind of workout, which allows for comparing several.
  // More workouts make a gap steadier, so gaps are weighed by how many they're based on.
  const weight = (compared: Compared[]) => Math.abs(gapOf(compared)) * Math.sqrt(compared.length);
  const slides: number[] = [];
  for (let slide = minSlide; slide <= length - minSlide; slide++) {
    const usable = kinds.map(({ entries }) => compare(entries, days, slide)).filter(enough);
    if (usable.length) slides.push(Math.max(...usable.map(weight)));
  }
  const luck = (compared: Compared[]) => (slides.filter((other) => other >= weight(compared)).length + 1) / (slides.length + 1);

  return {
    groups: kinds.map(({ kind, compared, gap }) => {
      const clear = Math.abs(gap) >= minGap && slides.length >= minSlides && luck(compared) <= maxLuck;
      return {
        label: kind.label,
        gap,
        clear,
        text: wording(kind.one, gap, clear),
        flares: flaresIn(compared),
        workouts: compared
          .map(({ entry: { workout, heartRate }, usual, similar }) => ({ date: workout.date, name: workout.name, minutes: workout.minutes, heartRate, usual, similar }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      };
    }),
  };
}
