import { NextResponse } from "next/server";
import { DatabaseConfigurationError } from "@/lib/database";
import { getRequestSession } from "@/lib/auth-session";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import {
  DuplicateMetricDateError,
  fillDailyMetrics,
  insertDailyMetrics,
  insertNewDailyMetrics,
  readDailyMetrics,
  readMetricAverages,
} from "@/lib/metricsRepository";
import { recentCheckIns } from "@/lib/journal";
import { readImportedDetails } from "@/lib/importedDetails";
import { readAnalyses } from "@/lib/analysis/analysisResults";
import { mergeSymptoms, mergeWorkouts } from "@/lib/mergeImported";
import { countUseSoon } from "@/lib/usageCounts";
import { readVitals } from "@/lib/vitalsRepository";
import { EXPORT_SOURCES, type DailyMetrics, type ExportSource } from "@/types/metrics";

const isExportSource = (value: unknown): value is ExportSource => EXPORT_SOURCES.includes(value as ExportSource);

export const runtime = "nodejs";

class MetricsPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetricsPayloadError";
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonNegativeInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) <= 2147483647;

const parseEntries = (
  value: unknown,
  quantityKey: "calories" | "steps" | "durationMinutes",
): Array<{ id: string; name: string; durationMinutes: number; quantity: number }> => {
  if (!Array.isArray(value)) {
    throw new MetricsPayloadError("Metric contribution lists must be arrays.");
  }

  if (value.length > 500) throw new MetricsPayloadError("Each daily contribution list supports up to 500 entries.");

  return value.map((entry) => {
    if (!isObject(entry)) {
      throw new MetricsPayloadError("Metric contributions must be objects.");
    }

    const name = typeof entry.name === "string" ? entry.name.trim() : "";
    const durationMinutes = entry.durationMinutes;
    const quantity = entry[quantityKey];
    if (
      !name
      || name.length > 120
      || !isNonNegativeInteger(durationMinutes)
      || durationMinutes > 1440
      || !isNonNegativeInteger(quantity)
    ) {
      throw new MetricsPayloadError("Contribution names, durations, or amounts are invalid.");
    }

    return {
      id: typeof entry.id === "string" ? entry.id : "",
      name,
      durationMinutes,
      quantity,
    };
  });
};

const parseMetricBatch = (payload: unknown): DailyMetrics[] => {
  if (!Array.isArray(payload) || payload.length === 0 || payload.length > 5000) {
    throw new MetricsPayloadError("Submit between 1 and 5,000 daily records per import.");
  }

  const dates = new Set<string>();
  return payload.map((item) => {
    if (!isObject(item)) {
      throw new MetricsPayloadError("Each daily record must be an object.");
    }

    const date = typeof item.date === "string" ? item.date : "";
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
    if (date.startsWith("0000") || !parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new MetricsPayloadError("Dates must be real calendar dates in YYYY-MM-DD format.");
    }
    if (dates.has(date)) {
      throw new MetricsPayloadError(`The import contains more than one record for ${date}.`);
    }
    dates.add(date);

    if (item.source !== undefined && item.source !== "import" && !isExportSource(item.source)) {
      throw new MetricsPayloadError(`source must be import or one of ${EXPORT_SOURCES.join(", ")}.`);
    }
    const source = isExportSource(item.source) ? item.source : "import";

    // Export days can be missing a total (no sleep data, say). CSV rows can't.
    const metricFields = ["steps", "moveCalories", "restMinutes", "breatheMinutes"] as const;
    for (const field of metricFields) {
      if (source !== "import" && item[field] === null) continue;
      if (!isNonNegativeInteger(item[field])) {
        throw new MetricsPayloadError(`${field} must be a non-negative whole number.`);
      }
    }
    if (metricFields.every((field) => item[field] === null)) {
      throw new MetricsPayloadError(`${date} needs at least one daily total.`);
    }
    if (Number(item.restMinutes) > 1440 || Number(item.breatheMinutes) > 1440) {
      throw new MetricsPayloadError("Daily minutes must be between 0 and 1440.");
    }
    const score = item.readinessScore ?? null;
    if (score !== null && (!isNonNegativeInteger(score) || score > 100)) {
      throw new MetricsPayloadError("readinessScore must be a whole number between 0 and 100.");
    }

    const activities = parseEntries(item.activities, "calories").map(({ id, name, durationMinutes, quantity }) => ({
      id, name, durationMinutes, calories: quantity,
    }));
    const stepActivities = parseEntries(item.stepActivities, "steps").map(({ id, name, durationMinutes, quantity }) => ({
      id, name, durationMinutes, steps: quantity,
    }));
    const restPeriods = parseEntries(item.restPeriods, "durationMinutes").map(({ id, name, durationMinutes }) => ({
      id, name, durationMinutes,
    }));
    const breathworkSessions = parseEntries(item.breathworkSessions, "durationMinutes").map(({ id, name, durationMinutes }) => ({
      id, name, durationMinutes,
    }));

    const contributionTotals = [
      [activities.length, activities.reduce((total, entry) => total + entry.calories, 0), item.moveCalories],
      [stepActivities.length, stepActivities.reduce((total, entry) => total + entry.steps, 0), item.steps],
      [restPeriods.length, restPeriods.reduce((total, entry) => total + entry.durationMinutes, 0), item.restMinutes],
      [breathworkSessions.length, breathworkSessions.reduce((total, entry) => total + entry.durationMinutes, 0), item.breatheMinutes],
    ];
    if (contributionTotals.some(([count, contributionTotal, dailyTotal]) => count !== 0 && contributionTotal !== dailyTotal)) {
      throw new MetricsPayloadError("Each contribution list must sum exactly to its daily metric total.");
    }

    return {
      date,
      source,
      steps: item.steps as number | null,
      moveCalories: item.moveCalories as number | null,
      restMinutes: item.restMinutes as number | null,
      breatheMinutes: item.breatheMinutes as number | null,
      readinessScore: score,
      activities,
      stepActivities,
      restPeriods,
      breathworkSessions,
    };
  });
};

const databaseUnavailableResponse = () => NextResponse.json(
  { error: "Your records are temporarily unavailable. Please try again." },
  { status: 503 },
);

const unauthorizedResponse = () => NextResponse.json({ error: "Authentication required." }, { status: 401 });

export async function GET(request: Request) {
  try {
    const session = await getRequestSession(request.headers);
    if (!session) {
      return unauthorizedResponse();
    }

    const userId = session.user.id;
    const [metrics, averages, checkIns, vitals, imported] = await Promise.all([
      readDailyMetrics(userId),
      readMetricAverages(userId),
      // Every check-in, including days that have no imported totals.
      recentCheckIns(userId, 365),
      readVitals(userId),
      readImportedDetails(userId),
    ]);
    const days = mergeSymptoms(checkIns, imported.symptoms);
    return NextResponse.json({
      metrics,
      averages,
      checkIns: days,
      vitals,
      workouts: imported.workouts,
      analyses: await readAnalyses(userId, { metrics: mergeWorkouts(metrics, imported.workouts), checkIns: days, vitals, workouts: imported.workouts }),
    });
  } catch (error) {
    if (error instanceof DatabaseConfigurationError) {
      return databaseUnavailableResponse();
    }
    console.error("Unable to read daily metrics from PostgreSQL.");
    return databaseUnavailableResponse();
  }
}

export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  let session;
  try {
    session = await getRequestSession(request.headers);
  } catch {
    console.error("Unable to validate the metrics API session.");
    return databaseUnavailableResponse();
  }
  if (!session) {
    return unauthorizedResponse();
  }

  const previewOwner = request.headers.get("X-Baseline-Preview-Owner");
  if (previewOwner !== null && previewOwner !== session.user.id) {
    return NextResponse.json({ error: "Your account changed. Preview the records again." }, { status: 409 });
  }
  let metrics: DailyMetrics[];
  try {
    const limit = 5 * 1024 * 1024;
    const tooLarge = () => NextResponse.json({ error: "Split the import into batches smaller than 5 MiB." }, { status: 413 });
    if (Number(request.headers.get("content-length")) > limit) return tooLarge();
    const reader = request.body?.getReader();
    if (!reader) throw new MetricsPayloadError("The import is empty.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          return tooLarge();
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    metrics = parseMetricBatch(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch (error) {
    const message = error instanceof MetricsPayloadError ? error.message : "The import payload is invalid.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    // ?existing=skip keeps days already saved and reports them, instead of
    // rejecting the whole import. ?existing=fill also fills in blank totals on
    // those days, so a second source can add what the first one didn't record.
    const existing = new URL(request.url).searchParams.get("existing");
    if (existing === "fill") {
      const { inserted, filledDates, skippedDates } = await fillDailyMetrics(session.user.id, metrics);
      countUseSoon(session.user.id, "import");
      return NextResponse.json({ inserted, filled: filledDates, skipped: skippedDates }, { status: 201 });
    }
    if (existing === "skip") {
      const { inserted, skippedDates } = await insertNewDailyMetrics(session.user.id, metrics);
      countUseSoon(session.user.id, "import");
      return NextResponse.json({ inserted, skipped: skippedDates }, { status: 201 });
    }
    const inserted = await insertDailyMetrics(session.user.id, metrics);
    countUseSoon(session.user.id, "import");
    return NextResponse.json({ inserted }, { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateMetricDateError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof DatabaseConfigurationError) {
      return databaseUnavailableResponse();
    }
    console.error("Unable to import daily metrics into PostgreSQL.");
    return databaseUnavailableResponse();
  }
}