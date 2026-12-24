import type { Activity } from "@/types/metrics";

export type ImportSourceId = "garmin" | "strava" | "oura";

/** One day of totals read from an export. null means the export had nothing for it. */
export type ImportedDay = {
  date: string;
  steps: number | null;
  moveCalories: number | null;
  restMinutes: number | null;
  breatheMinutes: number | null;
  /** Workouts that add up to moveCalories exactly (Strava), shown on the Move page. */
  activities?: Activity[];
  /** Breathing or meditation sessions that add up to breatheMinutes exactly. */
  breathworkSessions?: { id: string; name: string; durationMinutes: number }[];
  /** A short note for the preview table, like "2 workouts". */
  detail?: string;
};

/** One day's heart readings. HRV here is RMSSD, as Garmin and Oura measure it. */
export type ImportedVitals = {
  date: string;
  hrv: number | null;
  restingHeartRate: number | null;
};

export type ImportSummary = {
  days: ImportedDay[];
  vitals: ImportedVitals[];
  /** Plain-language notes about what was left out, shown under the preview. */
  notes: string[];
};

/** A text file read out of an export, with its path inside the zip or folder. */
export type ArchiveText = { path: string; text: string };

export class ExportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExportFileError";
  }
}

export const MAX_MINUTES = 1440;
export const MAX_INTEGER = 2147483647;
export const HRV_RANGE = [1, 300] as const;
export const RESTING_HR_RANGE = [20, 250] as const;
/** A workout's average heart rate in bpm and distance in meters. Anything outside is a glitch. */
export const WORKOUT_HR_RANGE = [30, 250] as const;
export const WORKOUT_DISTANCE_RANGE = [1, 1_000_000] as const;

export const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

export const inRange = (value: number | null, [min, max]: readonly [number, number]) =>
  value !== null && Number.isFinite(value) && value >= min && value <= max ? Math.round(value * 10) / 10 : null;

/** A whole, non-negative count, or null when the value is missing or not a number. */
export const count = (value: number | null, max = MAX_INTEGER) =>
  value !== null && Number.isFinite(value) && value >= 0 ? Math.min(Math.round(value), max) : null;

export const sortByDate = <T extends { date: string }>(items: Iterable<T>) =>
  [...items].sort((a, b) => a.date.localeCompare(b.date));

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
