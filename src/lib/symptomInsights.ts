import { median, sportOf } from "./dashboardStats";
import type { DailyMetrics, DatedCheckIn, DayVitals } from "@/types/metrics";

// How symptoms line up with training, sleep and heart readings. Pure functions, so the rules
// can be unit tested and /demo can run them on sample records.
//
// The rules:
// - Only 1-to-5 score answers are compared. Yes/no answers such as "Meds taken" are left out on
//   purpose: people take meds or wear compression because a day is bad, so comparing those days
//   would make the thing that helps look like the cause.
// - Training looks at the change from the training day to the next one, not the level. People
//   train less in a flare, so comparing levels would make training look like it prevents symptoms.
// - Sleep, HRV and resting heart rate split days at the person's own median, and compare each
//   score with the days around it (up to 5 either side). That takes a flare week out of the
//   comparison: people sleep more in a flare, which would make long nights look harmful.
// - Nothing shows until both groups have enough days and the gap is clearly bigger than the
//   usual day-to-day spread. Every result says how many days it's based on.

export const INSIGHT_RULES = {
  windowDays: 90,
  minDays: 14,
  minPerGroup: 6,
  /** Smallest gap worth showing, in points on the 1-to-5 scale. */
  minGap: 0.5,
  /** Welch's t. Stricter than the usual 2 because several pairs are compared at once. */
  minT: 3,
  maxShown: 4,
  nearbyDays: 5,
  minNearby: 3,
} as const;

export type InsightInput = { metrics: DailyMetrics[]; checkIns: DatedCheckIn[]; vitals: DayVitals[] };

export type InsightGroup = { label: string; average: number; days: number };

export type SymptomInsight = {
  factor: "training" | "sleep" | "hrv" | "resting_heart_rate";
  field: string;
  text: string;
  /** Averages are points up or down: from the day before (training), or against the days around it. */
  groups: [InsightGroup, InsightGroup];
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

const hours = (minutes: number) => `${Math.floor(minutes / 60)} h${Math.round(minutes % 60) ? ` ${Math.round(minutes % 60)} min` : ""}`;
const one = (value: number) => value.toFixed(1);
const change = (value: number) => (Math.abs(value) < 0.05 ? "stayed about the same" : `went ${value > 0 ? "up" : "down"} ${one(Math.abs(value))}`);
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
  const minutes = new Map(rows.map((row) => [row.date, trainingMinutes(row)]));
  const series = (entries: Array<[string, number | null]>) =>
    new Map(entries.filter((e): e is [string, number] => e[1] !== null && e[0] >= start && e[0] <= end));
  const sleep = series(rows.map((r) => [r.date, SLEEP_SOURCES.includes(r.source ?? "") ? r.restMinutes : null]));
  const hrv = series(vitals.map((v) => [v.date, v.hrv]));
  const heart = series(vitals.map((v) => [v.date, v.restingHeartRate]));

  const fields = [...new Set([...scores.values()].flatMap((s) => [...s.keys()]))];
  const found: SymptomInsight[] = [];

  const compare = (
    base: Pick<SymptomInsight, "factor" | "field">,
    first: { label: string; values: number[] },
    second: { label: string; values: number[] },
    text: (a: number, b: number) => string,
  ) => {
    const { minPerGroup, minGap, minT } = INSIGHT_RULES;
    if (first.values.length < minPerGroup || second.values.length < minPerGroup) return;
    const a = mean(first.values);
    const b = mean(second.values);
    const strength = welchT(first.values, second.values);
    if (Math.abs(a - b) < minGap || strength < minT) return;
    found.push({
      ...base,
      text: text(a, b),
      strength,
      groups: [
        { label: first.label, average: a, days: first.values.length },
        { label: second.label, average: b, days: second.values.length },
      ],
    });
  };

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

  // Longer training days are the ones above the person's median, counting rest days as zero.
  const typical = median([...minutes.values()]);
  for (const field of fields) {
    if (typical !== null) {
      const after = { longer: [] as number[], lighter: [] as number[] };
      for (const [date, trained] of minutes) {
        const that = scores.get(date)?.get(field);
        const next = scores.get(addDays(date, 1))?.get(field);
        if (that === undefined || next === undefined) continue;
        after[trained > typical ? "longer" : "lighter"].push(next - that);
      }
      compare(
        { factor: "training", field },
        { label: `After over ${Math.round(typical)} min`, values: after.longer },
        { label: "After less or none", values: after.lighter },
        (a, b) => `The day after more than ${Math.round(typical)} minutes of training, ${field} ${change(a)}. After lighter days it ${change(b)}.`,
      );
    }
    const splits = [
      { factor: "sleep", values: sleep, low: "shorter nights", high: "longer nights", edge: (v: number) => hours(v) },
      { factor: "hrv", values: hrv, low: "lower HRV days", high: "higher HRV days", edge: (v: number) => `${Math.round(v)} ms` },
      { factor: "resting_heart_rate", values: heart, low: "lower resting heart rate days", high: "higher resting heart rate days", edge: (v: number) => `${Math.round(v)} bpm` },
    ] as const;
    for (const { factor, values, low, high, edge } of splits) {
      const middle = median([...values.values()]);
      if (middle === null) continue;
      const below: number[] = [];
      const above: number[] = [];
      for (const [date, value] of values) {
        const difference = againstNearby(date, field);
        if (difference !== null) (value < middle ? below : above).push(difference);
      }
      compare(
        { factor, field },
        { label: `Under ${edge(middle)}`, values: below },
        { label: `${edge(middle)} or more`, values: above },
        (a, b) => {
          const when = factor === "sleep" ? "After" : "On";
          return `${when} ${low}, ${field} was ${versus(a)} the days around them. ${when} ${high} it was ${versus(b)} the days around them.`;
        },
      );
    }
  }
  // Training leads: it's the question people come with. Then the clearest gaps.
  found.sort((a, b) => Number(b.factor === "training") - Number(a.factor === "training") || b.strength - a.strength);
  return { status: "ready", days, insights: found.slice(0, INSIGHT_RULES.maxShown) };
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
