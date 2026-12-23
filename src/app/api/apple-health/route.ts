import { revalidatePath } from "next/cache";
import { apiError, isJsonRequest, ok, requireOwner, unavailable } from "@/lib/apiSession";
import { connectAppleHealth, disconnectAppleHealth, saveAppleHealth } from "@/lib/deviceSync/appleHealth";
import { HRV_RANGE, MAX_INTEGER, MAX_MINUTES, RESTING_HR_RANGE, type ImportedDay } from "@/lib/fileImports/types";
import { isDay, isObject, parseList, parseWorkout, wholeNumber } from "@/lib/importedDetailsPayload";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { countUseSoon } from "@/lib/usageCounts";
import type { DayVitals } from "@/types/metrics";

export const runtime = "nodejs";

const MAX_BYTES = 1024 * 1024;
const MAX_DAYS = 400;

const total = (value: unknown, max: number) => value === null || wholeNumber(value, 0, max);
const reading = (value: unknown, [min, max]: readonly [number, number]) =>
  value === null || (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max);

const parseDay = (item: unknown): ImportedDay | null =>
  isObject(item) &&
  isDay(item.date) &&
  total(item.steps, MAX_INTEGER) &&
  total(item.moveCalories, MAX_INTEGER) &&
  total(item.restMinutes, MAX_MINUTES) &&
  total(item.breatheMinutes, MAX_MINUTES)
    ? {
        date: item.date,
        steps: item.steps as number | null,
        moveCalories: item.moveCalories as number | null,
        restMinutes: item.restMinutes as number | null,
        breatheMinutes: item.breatheMinutes as number | null,
      }
    : null;

const parseVitals = (item: unknown): DayVitals | null =>
  isObject(item) &&
  isDay(item.date) &&
  reading(item.hrv, HRV_RANGE) &&
  reading(item.restingHeartRate, RESTING_HR_RANGE) &&
  (item.highHeartRateAlerts === undefined || wholeNumber(item.highHeartRateAlerts, 1, 1440))
    ? {
        date: item.date,
        hrv: item.hrv as number | null,
        restingHeartRate: item.restingHeartRate as number | null,
        ...(item.highHeartRateAlerts !== undefined && { highHeartRateAlerts: item.highHeartRateAlerts as number }),
      }
    : null;

/** Turns the sync on. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    await connectAppleHealth(owner);
    countUseSoon(owner, "import");
    return ok({ connected: true });
  } catch {
    console.error("Unable to connect Apple Health.");
    return unavailable();
  }
}

/** Turns the sync off. Days already saved stay. */
export async function DELETE(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    await disconnectAppleHealth(owner);
    return ok({ connected: false });
  } catch {
    console.error("Unable to disconnect Apple Health.");
    return unavailable();
  }
}

/** Saves days the phone read from Apple Health. Sending a day again updates what an earlier sync wrote. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  if (!isJsonRequest(request)) return apiError(415, "Send the days as JSON.");

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) return apiError(413, "Send fewer days at a time.");
    body = JSON.parse(text);
  } catch {
    return apiError(400, "The health data is invalid.");
  }
  if (!isObject(body)) return apiError(400, "The health data is invalid.");
  const days = parseList(body.days, parseDay, (d) => d.date, MAX_DAYS);
  if (!days) return apiError(400, "One of the days couldn't be read.");
  const vitals = parseList(body.vitals, parseVitals, (v) => v.date, MAX_DAYS);
  if (!vitals) return apiError(400, "One of the heart readings couldn't be read.");
  const workouts = parseList(body.workouts, parseWorkout, (w) => `${w.startedAt}|${w.name}`);
  if (!workouts) return apiError(400, "One of the workouts couldn't be read.");

  try {
    const saved = await saveAppleHealth(owner, { days, vitals, workouts });
    if (!saved) return apiError(409, "Apple Health isn't connected any more. Connect it again to keep syncing.");
    revalidatePath("/home", "layout");
    return ok(saved);
  } catch {
    console.error("Unable to save Apple Health days.");
    return unavailable();
  }
}
