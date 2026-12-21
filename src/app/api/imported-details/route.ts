import { revalidatePath } from "next/cache";
import { apiError, isJsonRequest, ok, requireOwner, unavailable } from "@/lib/apiSession";
import { APPLE_SYMPTOM_LABELS } from "@/lib/appleHealth/symptoms";
import { saveImportedSymptoms, saveImportedWorkouts } from "@/lib/importedDetails";
import { validDay } from "@/lib/journal";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import type { ImportedSymptom, ImportedWorkout } from "@/types/metrics";

export const runtime = "nodejs";

const MAX_BYTES = 1024 * 1024;
const MAX_ITEMS = 5000;
const symptomNames = new Set(APPLE_SYMPTOM_LABELS);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const wholeNumber = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const isDay = (value: unknown): value is string => typeof value === "string" && validDay(value);

const parseSymptom = (item: unknown): ImportedSymptom | null =>
  isObject(item) &&
  isDay(item.date) &&
  symptomNames.has(String(item.symptom)) &&
  (item.severity === null || wholeNumber(item.severity, 1, 5))
    ? { date: item.date, symptom: String(item.symptom), severity: item.severity as number | null }
    : null;

const parseWorkout = (item: unknown): ImportedWorkout | null => {
  if (!isObject(item) || !isDay(item.date) || typeof item.name !== "string" || typeof item.startedAt !== "string") return null;
  const name = item.name.trim();
  const started = /^\d{4}-\d{2}-\d{2}T/.test(item.startedAt) ? Date.parse(item.startedAt) : NaN;
  // The local date can be a day either side of the UTC one, never further.
  const near = Math.abs(started - Date.parse(`${item.date}T12:00:00Z`)) <= 36 * 3_600_000;
  return name && name.length <= 120 && near && wholeNumber(item.minutes, 1, 1440)
    ? { date: item.date, startedAt: new Date(started).toISOString(), name, minutes: item.minutes as number }
    : null;
};

/** Every item parsed, or null if any is invalid or appears twice (one INSERT can't update a row twice). */
function parseList<T>(value: unknown, parse: (item: unknown) => T | null, keyOf: (item: T) => string): T[] | null {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) return null;
  const seen = new Map<string, T>();
  for (const item of value) {
    const parsed = parse(item);
    if (!parsed || seen.has(keyOf(parsed))) return null;
    seen.set(keyOf(parsed), parsed);
  }
  return [...seen.values()];
}

/** Saves symptoms and workouts read from an Apple Health export in the browser. Sending a day again updates it. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const previewOwner = request.headers.get("X-Baseline-Preview-Owner");
  if (previewOwner !== null && previewOwner !== owner) return apiError(409, "Your account changed. Preview the records again.");
  if (!isJsonRequest(request)) return apiError(415, "Send the import as JSON.");

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) return apiError(413, "Send smaller batches.");
    body = JSON.parse(text);
  } catch {
    return apiError(400, "The import payload is invalid.");
  }
  if (!isObject(body)) return apiError(400, "The import payload is invalid.");
  const symptoms = parseList(body.symptoms ?? [], parseSymptom, (s) => `${s.date}|${s.symptom}`);
  if (!symptoms) return apiError(400, "One of the symptoms couldn't be read.");
  const workouts = parseList(body.workouts ?? [], parseWorkout, (w) => `${w.startedAt}|${w.name}`);
  if (!workouts) return apiError(400, "One of the workouts couldn't be read.");

  try {
    const saved = {
      symptoms: await saveImportedSymptoms(owner, symptoms),
      workouts: await saveImportedWorkouts(owner, workouts),
    };
    revalidatePath("/home", "layout");
    return ok(saved, 201);
  } catch {
    console.error("Unable to save imported symptoms and workouts.");
    return unavailable();
  }
}
