import { revalidatePath } from "next/cache";
import { apiError, isJsonRequest, ok, requireOwner, unavailable } from "@/lib/apiSession";
import { APPLE_SYMPTOM_LABELS } from "@/lib/appleHealth/symptoms";
import { saveImportedSymptoms, saveImportedWorkouts } from "@/lib/importedDetails";
import { isDay, isObject, parseList, parseWorkout, wholeNumber } from "@/lib/importedDetailsPayload";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import type { ImportedSymptom } from "@/types/metrics";

export const runtime = "nodejs";

const MAX_BYTES = 1024 * 1024;
const symptomNames = new Set(APPLE_SYMPTOM_LABELS);

const parseSymptom = (item: unknown): ImportedSymptom | null =>
  isObject(item) &&
  isDay(item.date) &&
  symptomNames.has(String(item.symptom)) &&
  (item.severity === null || wholeNumber(item.severity, 1, 5))
    ? { date: item.date, symptom: String(item.symptom), severity: item.severity as number | null }
    : null;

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
