import type { CheckInSymptom, DailyMetrics, DatedCheckIn, DayCheckIn } from "@/types/metrics";
import { FACES, FLUID_RANGES } from "./checkInValues";

export type MetricKey = "steps" | "moveCalories" | "restMinutes" | "breatheMinutes" | "readinessScore";
export type Sport = "run" | "ride" | "swim" | "yoga" | "strength";

export const sportLabels: Record<Sport, string> = {
  run: "Run",
  ride: "Ride",
  swim: "Swim",
  yoga: "Yoga",
  strength: "Strength",
};

const sportPatterns: Array<[Sport, RegExp]> = [
  ["run", /\b(run|running|jog|tempo|interval)/i],
  ["ride", /\b(ride|cycl|bike|biking|spin)/i],
  ["swim", /\bswim/i],
  ["yoga", /\b(yoga|pilates|stretch)/i],
  ["strength", /\b(strength|weights?|lift|core|mobility|gym)/i],
];

/** Works out the sport from an activity name. Walking and unknown activities return null. */
export function sportOf(name: string): Sport | null {
  for (const [sport, pattern] of sportPatterns) {
    if (pattern.test(name)) return sport;
  }
  return null;
}

const valueOf = (row: DailyMetrics, key: MetricKey): number | null => {
  const value = row[key];
  return typeof value === "number" ? value : null;
};

const dayNumber = (date: string) => Date.parse(`${date}T12:00:00Z`) / 86_400_000;

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Median of the days in the `days` before the latest record. Needs at least
 * four recorded days so one or two entries don't pass for a baseline.
 */
export function priorMedian(rows: DailyMetrics[], latest: Pick<DailyMetrics, "date">, key: MetricKey, days = 28): number | null {
  const end = dayNumber(latest.date);
  const values = rows.flatMap((row) => {
    const offset = end - dayNumber(row.date);
    const value = valueOf(row, key);
    return offset >= 1 && offset <= days && value !== null ? [value] : [];
  });
  return values.length < 4 ? null : median(values);
}

/** Percentage difference from a baseline, rounded. Null when there is nothing to compare. */
export function percentChange(value: number | null, baseline: number | null): number | null {
  if (value === null || baseline === null || baseline === 0) return null;
  return Math.round(((value - baseline) / baseline) * 100);
}

/** Values for the last `days` calendar days ending on the latest record, null where nothing was recorded. */
export function recentSeries(rows: DailyMetrics[], latest: DailyMetrics, key: MetricKey, days = 28): Array<number | null> {
  const byDay = new Map(rows.map((row) => [dayNumber(row.date), row]));
  const end = dayNumber(latest.date);
  return Array.from({ length: days }, (_, i) => {
    const row = byDay.get(end - (days - 1 - i));
    return row ? valueOf(row, key) : null;
  });
}

export type ReadinessBand = {
  tone: "good" | "steady" | "low" | "none";
  headline: string;
  detail: string;
  /** Points above (positive) or below the 28-day median, or null without enough days. */
  versusMedian: number | null;
};

/** Turns the readiness score into one line someone can take in at a glance. */
export function readinessBand(rows: DailyMetrics[], latest: Pick<DailyMetrics, "date" | "readinessScore">): ReadinessBand {
  const score = latest.readinessScore;
  if (score === null) {
    return { tone: "none", headline: "No readiness score today", detail: "Your other numbers for the day are below.", versusMedian: null };
  }
  const baseline = priorMedian(rows, latest, "readinessScore");
  const diff = baseline === null ? null : Math.round(score - baseline);
  const detail =
    diff === null
      ? "Not enough recent days to compare with your usual yet."
      : diff === 0
        ? "Right at your 28-day median."
        : `${Math.abs(diff)} ${Math.abs(diff) === 1 ? "point" : "points"} ${diff > 0 ? "above" : "below"} your 28-day median.`;
  if (score >= 70) return { tone: "good", headline: "Ready to train", detail, versusMedian: diff };
  if (score >= 50) return { tone: "steady", headline: "Take it steady", detail, versusMedian: diff };
  return { tone: "low", headline: "Recovery day", detail, versusMedian: diff };
}

export type TrainingSession = { sport: Sport; name: string; minutes: number };
export type TrainingDay = {
  date: string;
  sessions: TrainingSession[];
  readiness: number | null;
  lowEnergy: boolean;
  /** The day's check-in in one line, or null when there wasn't one. */
  checkIn: string | null;
};

/** One answer in a few words: "Dizziness 4/5", "Flare today: yes", "Fluids 2.5 L". */
export function symptomText(symptom: CheckInSymptom): string {
  if (symptom.kind === "score") return `${symptom.label} ${symptom.value}/5`;
  if (symptom.kind === "faces")
    return `${symptom.label} ${FACES[symptom.value - 1] ?? symptom.value}${symptom.description ? ` (${symptom.description.replace(/^About /, "about ")})` : ""}`;
  if (symptom.kind === "yes_no") return `${symptom.label}: ${symptom.value ? "yes" : "no"}`;
  if (symptom.kind === "range") {
    const label = FLUID_RANGES[symptom.unit === "oz" ? "oz" : "L"][symptom.value - 1]?.label ?? "";
    return `${symptom.label} ${label.replace(/^Under /, "under ")}`;
  }
  return `${symptom.label} ${symptom.value.toLocaleString("en-US")}${symptom.unit ? ` ${symptom.unit}` : ""}`;
}

/**
 * A check-in as one line. With scoresOnly, yes/no and number answers and the "/5" are left
 * out so the line stays short next to a workout. Returns null when nothing was recorded.
 */
export function checkInLine(checkIn: DayCheckIn | undefined, { scoresOnly = false } = {}): string | null {
  if (!checkIn) return null;
  const out = scoresOnly ? "" : "/5";
  const parts = [
    checkIn.energy !== null ? `Energy ${checkIn.energy}${out}` : null,
    checkIn.soreness !== null ? `Soreness ${checkIn.soreness}${out}` : null,
    ...(checkIn.symptoms ?? [])
      .filter((s) => !scoresOnly || s.kind === "score")
      .map((s) => (scoresOnly ? `${s.label} ${s.value}` : symptomText(s))),
  ].filter((part): part is string => part !== null);
  return parts.length ? parts.join(" · ") : null;
}

/**
 * Each calendar day in the window with its sport sessions, readiness and whether energy was
 * checked in as low. `checkIns` adds the ones on days without any daily totals.
 */
export function trainingDays(rows: DailyMetrics[], latest: { date: string }, days: number, checkIns: DatedCheckIn[] = []): TrainingDay[] {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const checkInByDate = new Map(checkIns.map((c) => [c.date, c.checkIn]));
  const end = new Date(`${latest.date}T12:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(end);
    day.setUTCDate(end.getUTCDate() - (days - 1 - i));
    const date = day.toISOString().slice(0, 10);
    const row = byDate.get(date);
    const sessions = (row?.activities ?? []).flatMap((activity) => {
      const sport = sportOf(activity.name);
      return sport ? [{ sport, name: activity.name, minutes: activity.durationMinutes }] : [];
    });
    const checkIn = checkInByDate.get(date) ?? row?.checkIn;
    const energy = checkIn?.energy ?? null;
    return {
      date,
      sessions,
      readiness: row?.readinessScore ?? null,
      lowEnergy: energy !== null && energy <= 2,
      checkIn: checkInLine(checkIn),
    };
  });
}

/** Most recent sport sessions, newest first. */
export function recentSessions(rows: DailyMetrics[], limit = 6) {
  return [...rows]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((row) =>
      row.activities.flatMap((activity) => {
        const sport = sportOf(activity.name);
        const checkIn = checkInLine(row.checkIn, { scoresOnly: true });
        return sport
          ? [{ date: row.date, sport, name: activity.name, minutes: activity.durationMinutes, calories: activity.calories, ...(checkIn && { checkIn }) }]
          : [];
      }),
    )
    .slice(0, limit);
}

export const formatNumber = (value: number | null) => (value === null ? "—" : value.toLocaleString("en-US"));

export const formatMinutes = (value: number | null) => {
  if (value === null) return "—";
  if (value < 60) return `${value}m`;
  return `${Math.floor(value / 60)}h ${String(value % 60).padStart(2, "0")}m`;
};

export const formatSigned = (value: number | null) =>
  value === null ? "n/a" : value > 0 ? `+${value.toLocaleString("en-US")}` : value.toLocaleString("en-US");
