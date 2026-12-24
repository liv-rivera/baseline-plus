import { WORKOUT_DISTANCE_RANGE, WORKOUT_HR_RANGE } from "@/lib/fileImports/types";
import { validDay } from "@/lib/journal";
import type { ImportedWorkout } from "@/types/metrics";

// Checks for records sent by the import page and the phone app.

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export const wholeNumber = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
export const isDay = (value: unknown): value is string => typeof value === "string" && validDay(value);

const optionalNumber = (value: unknown, min: number, max: number) =>
  value === undefined || (typeof value === "number" && value >= min && value <= max);

export const parseWorkout = (item: unknown): ImportedWorkout | null => {
  if (!isObject(item) || !isDay(item.date) || typeof item.name !== "string" || typeof item.startedAt !== "string") return null;
  const name = item.name.trim();
  const started = /^\d{4}-\d{2}-\d{2}T/.test(item.startedAt) ? Date.parse(item.startedAt) : NaN;
  // The local date can be a day either side of the UTC one, never further.
  const near = Math.abs(started - Date.parse(`${item.date}T12:00:00Z`)) <= 36 * 3_600_000;
  return name && name.length <= 120 && near && wholeNumber(item.minutes, 1, 1440) &&
    optionalNumber(item.distanceMeters, ...WORKOUT_DISTANCE_RANGE) &&
    optionalNumber(item.averageHeartRate, ...WORKOUT_HR_RANGE)
    ? {
        date: item.date,
        startedAt: new Date(started).toISOString(),
        name,
        minutes: item.minutes as number,
        ...(item.distanceMeters !== undefined && { distanceMeters: item.distanceMeters as number }),
        ...(item.averageHeartRate !== undefined && { averageHeartRate: item.averageHeartRate as number }),
      }
    : null;
};

/** Every item parsed, or null if any is invalid or appears twice (one INSERT can't update a row twice). */
export function parseList<T>(
  value: unknown,
  parse: (item: unknown) => T | null,
  keyOf: (item: T) => string,
  maxItems = 5000,
): T[] | null {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  const seen = new Map<string, T>();
  for (const item of value) {
    const parsed = parse(item);
    if (!parsed || seen.has(keyOf(parsed))) return null;
    seen.set(keyOf(parsed), parsed);
  }
  return [...seen.values()];
}
