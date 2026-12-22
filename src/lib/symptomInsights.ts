import { median, sportOf } from "./dashboardStats";
import type { DailyMetrics, DatedCheckIn, DayVitals } from "@/types/metrics";

// How symptoms line up with sleep and heart readings. Training has its own file, trainingResponse.ts,
// because its effect can take days to show. Pure functions, so the rules
// can be unit tested and /demo can run them on sample records.
//
// The rules:
// - Only 1-to-5 score answers are compared. Yes/no answers such as "Meds taken" are left out on
//   purpose: people take meds or wear compression because a day is bad, so comparing those days
//   would make the thing that helps look like the cause.
// - Sleep, HRV and resting heart rate split days at the person's own median, and compare each
//   score with the days around it (up to 5 either side). That takes a flare week out of the
//   comparison: people sleep more in a flare, which would make long nights look harmful.
// - Nothing shows until both groups have enough days and the gap is clearly bigger than the
//   usual day-to-day spread. Every result says how many days it's based on.
// - Then it has to beat luck. Symptoms and readings both come in runs of good and bad days, so two
//   unrelated runs often overlap. The check slides the readings along the calendar, a few days
//   further each time, and does every comparison again. A finding stays only if fewer than 1 in 20
//   of those mismatched calendars has any comparison as clear as it. Sliding keeps each run in one
//   piece, which shuffling single days wouldn't. A pattern that repeats exactly every week can't
//   pass, because it can't be told apart from the day of the week.
// - A flare can still move symptoms and readings together. That's a real pattern but not an effect of
//   the reading, so the wording never says why. analysis/bench measures how often each happens.

export const INSIGHT_RULES = {
  windowDays: 90,
  /** Four weeks. Any fewer and there aren't enough other calendars to check against luck. */
  minDays: 28,
  minPerGroup: 6,
  /** Smallest gap worth showing, in points on the 1-to-5 scale. */
  minGap: 0.5,
  /** Welch's t. Stricter than the usual 2 because several pairs are compared at once. */
  minT: 3,
  maxShown: 4,
  nearbyDays: 5,
  minNearby: 3,
  /** Shortest slide for the luck check. A day or two can still line up with the real calendar. */
  minSlide: 3,
  maxLuck: 0.05,
} as const;

export type InsightInput = { metrics: DailyMetrics[]; checkIns: DatedCheckIn[]; vitals: DayVitals[] };

export type InsightGroup = { label: string; average: number; days: number };

export type SymptomInsight = {
  factor: "sleep" | "hrv" | "resting_heart_rate";
  field: string;
  text: string;
  /** Averages are points up or down against the days around it. */
  groups: [InsightGroup, InsightGroup];
  /** Welch's t, capped so it always fits in JSON. */
  strength: number;
};

export type InsightResult = { status: "collecting"; days: number } | { status: "ready"; days: number; insights: SymptomInsight[] };

const addDays = (date: string, offset: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};

/** Every 1-to-5 answer on a check-in, by field name. */
export function scoresOf({ checkIn }: DatedCheckIn): Map<string, number> {
  const scores = new Map<string, number>();
  if (checkIn.energy !== null) scores.set("Energy", checkIn.energy);
  if (checkIn.soreness !== null) scores.set("Soreness", checkIn.soreness);
  for (const s of checkIn.symptoms ?? []) if (s.kind === "score") scores.set(s.label, s.value);
  return scores;
}

export const trainingMinutes = (row: DailyMetrics) =>
  row.activities.reduce((sum, a) => sum + (sportOf(a.name) ? a.durationMinutes : 0), 0);

/** Sources whose rest minutes are a night's sleep. Typed-in and CSV rest isn't. */
const SLEEP_SOURCES = ["apple_health", "garmin", "oura", "strava", "demo"];

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Welch's t for two groups. Infinity when neither group varies at all. */
export function welchT(a: number[], b: number[]) {
  const variance = (values: number[]) => {
    const m = mean(values);
    return values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1);
  };
  const error = Math.sqrt(variance(a) / a.length + variance(b) / b.length);
  const gap = Math.abs(mean(a) - mean(b));
  return error === 0 ? (gap === 0 ? 0 : Infinity) : gap / error;
}

/** One comparison: each day's score against the days around it, and which side of the middle its reading fell. Null when missing. */
type Pair = { differences: Array<number | null>; above: Array<boolean | null> };

/** Splits the scores by the reading `slide` days along the calendar, going back to the start at the end. */
function split({ differences, above }: Pair, slide = 0) {
  const groups: { below: number[]; above: number[] } = { below: [], above: [] };
  differences.forEach((difference, day) => {
    const side = above[(day + slide) % above.length];
    if (difference !== null && side !== null) (side ? groups.above : groups.below).push(difference);
  });
  return groups;
}
const enough = (groups: ReturnType<typeof split>) => Math.min(groups.below.length, groups.above.length) >= INSIGHT_RULES.minPerGroup;

/**
 * How often mismatched calendars look at least as clear as a finding, from 0 to 1. Each calendar is
 * judged by its clearest comparison, which allows for the number of symptoms being compared.
 */
function luckCheck(pairs: Pair[], length: number) {
  const slides: Array<Array<number | null>> = [];
  for (let slide = INSIGHT_RULES.minSlide; slide <= length - INSIGHT_RULES.minSlide; slide++)
    slides.push(
      pairs.map((pair) => {
        const groups = split(pair, slide);
        return enough(groups) ? welchT(groups.below, groups.above) : null;
      }),
    );
  return (pair: Pair, strength: number) => {
    const index = pairs.indexOf(pair);
    const usable = slides.filter((slide) => slide[index] !== null);
    const asClear = usable.filter((slide) => slide.some((t) => t !== null && t >= strength)).length;
    return (asClear + 1) / (usable.length + 1);
  };
}

const hours = (minutes: number) => `${Math.floor(minutes / 60)} h${Math.round(minutes % 60) ? ` ${Math.round(minutes % 60)} min` : ""}`;
const one = (value: number) => value.toFixed(1);
const versus = (value: number) => (Math.abs(value) < 0.05 ? "about the same as" : `${one(Math.abs(value))} ${value > 0 ? "higher" : "lower"} than`);

export function symptomInsights({ metrics, checkIns, vitals }: InsightInput): InsightResult {
  const end = [...checkIns.map((c) => c.date)].sort().at(-1);
  if (!end) return { status: "collecting", days: 0 };
  const start = addDays(end, -(INSIGHT_RULES.windowDays - 1));
  const recent = checkIns.filter((c) => c.date >= start);
  const scores = new Map(recent.map((c) => [c.date, scoresOf(c)]));
  const days = [...scores.values()].filter((s) => s.size > 0).length;
  if (days < INSIGHT_RULES.minDays) return { status: "collecting", days };

  const rows = metrics.filter((m) => m.date >= addDays(start, -1) && m.date <= end);
  const series = (entries: Array<[string, number | null]>) =>
    new Map(entries.filter((e): e is [string, number] => e[1] !== null && e[0] >= start && e[0] <= end));
  const sleep = series(rows.map((r) => [r.date, SLEEP_SOURCES.includes(r.source ?? "") ? r.restMinutes : null]));
  const hrv = series(vitals.map((v) => [v.date, v.hrv]));
  const heart = series(vitals.map((v) => [v.date, v.restingHeartRate]));

  const fields = [...new Set([...scores.values()].flatMap((s) => [...s.keys()]))];
  // From the first check-in in the window, so empty weeks before someone joined don't count as calendar.
  const calendar: string[] = [];
  for (let date = [...scores.keys()].sort()[0]; date <= end; date = addDays(date, 1)) calendar.push(date);

  /** How far a day's score is from the average of the days around it. */
  const againstNearby = (date: string, field: string) => {
    const score = scores.get(date)?.get(field);
    if (score === undefined) return null;
    const nearby: number[] = [];
    for (let i = 1; i <= INSIGHT_RULES.nearbyDays; i++)
      for (const offset of [-i, i]) {
        const other = scores.get(addDays(date, offset))?.get(field);
        if (other !== undefined) nearby.push(other);
      }
    return nearby.length < INSIGHT_RULES.minNearby ? null : score - mean(nearby);
  };

  const factors = [
    { factor: "sleep", values: sleep, low: "shorter nights", high: "longer nights", edge: (v: number) => hours(v) },
    { factor: "hrv", values: hrv, low: "lower HRV days", high: "higher HRV days", edge: (v: number) => `${Math.round(v)} ms` },
    { factor: "resting_heart_rate", values: heart, low: "lower resting heart rate days", high: "higher resting heart rate days", edge: (v: number) => `${Math.round(v)} bpm` },
  ] as const;
  const comparisons = fields.flatMap((field) => {
    const differences = calendar.map((date) => againstNearby(date, field));
    return factors.flatMap((factor) => {
      const middle = median([...factor.values.values()]);
      if (middle === null) return [];
      const above = calendar.map((date) => (factor.values.has(date) ? factor.values.get(date)! >= middle : null));
      return [{ field, middle, ...factor, differences, above }];
    });
  });

  const clear = comparisons.flatMap((comparison) => {
    const groups = split(comparison);
    if (!enough(groups)) return [];
    const [a, b] = [mean(groups.below), mean(groups.above)];
    const strength = welchT(groups.below, groups.above);
    return Math.abs(a - b) < INSIGHT_RULES.minGap || strength < INSIGHT_RULES.minT ? [] : [{ comparison, groups, a, b, strength }];
  });
  if (!clear.length) return { status: "ready", days, insights: [] };

  const luck = luckCheck(comparisons, calendar.length);
  const found = clear
    .filter(({ comparison, strength }) => luck(comparison, strength) <= INSIGHT_RULES.maxLuck)
    .map(({ comparison: { factor, field, low, high, middle, edge }, groups, a, b, strength }): SymptomInsight => {
      const when = factor === "sleep" ? "After" : "On";
      return {
        factor,
        field,
        text: `${when} ${low}, ${field} was ${versus(a)} the days around them. ${when} ${high} it was ${versus(b)} the days around them.`,
        strength: Math.min(strength, 100),
        groups: [
          { label: `Under ${edge(middle)}`, average: a, days: groups.below.length },
          { label: `${edge(middle)} or more`, average: b, days: groups.above.length },
        ],
      };
    });
  found.sort((x, y) => y.strength - x.strength);
  return { status: "ready", days, insights: found.slice(0, INSIGHT_RULES.maxShown) };
}

/** Days in the window with both a score and a reading, for whichever of sleep, HRV and resting heart rate has the most. */
export function daysWithReadings({ metrics, checkIns, vitals }: InsightInput): number {
  const end = checkIns.map((c) => c.date).sort().at(-1);
  if (!end) return 0;
  const start = addDays(end, -(INSIGHT_RULES.windowDays - 1));
  const scored = new Set(checkIns.filter((c) => c.date >= start && scoresOf(c).size > 0).map((c) => c.date));
  const count = (dates: string[]) => new Set(dates.filter((date) => scored.has(date))).size;
  return Math.max(
    count(metrics.filter((m) => SLEEP_SOURCES.includes(m.source ?? "") && m.restMinutes !== null).map((m) => m.date)),
    count(vitals.filter((v) => v.hrv !== null).map((v) => v.date)),
    count(vitals.filter((v) => v.restingHeartRate !== null).map((v) => v.date)),
  );
}

export type SymptomRow = {
  field: string;
  /** One value per day, oldest first. null = not recorded. */
  values: Array<number | null>;
  /** Average of the latest 7 days and the 7 before, null with fewer than 3 answers. */
  week: number | null;
  previousWeek: number | null;
};

/** Each 1-to-5 field over the last `days` days ending on `end`, for the day-by-day strip. */
export function symptomRows(checkIns: DatedCheckIn[], end: string, days: number): SymptomRow[] {
  const byDate = new Map(checkIns.map((c) => [c.date, scoresOf(c)]));
  const at = (field: string, back: number) => byDate.get(addDays(end, -back))?.get(field) ?? null;
  const average = (field: string, from: number) => {
    const values = Array.from({ length: 7 }, (_, i) => at(field, from + i)).filter((v): v is number => v !== null);
    return values.length < 3 ? null : mean(values);
  };
  const dates = Array.from({ length: days }, (_, i) => addDays(end, -(days - 1 - i)));
  const fields = [...new Set(dates.flatMap((d) => [...(byDate.get(d)?.keys() ?? [])]))];
  return fields.map((field) => ({
    field,
    values: dates.map((d) => byDate.get(d)?.get(field) ?? null),
    week: average(field, 0),
    previousWeek: average(field, 7),
  }));
}
