import {
  HRV_RANGE,
  MAX_MINUTES,
  RESTING_HR_RANGE,
  count,
  inRange,
  isDate,
  plural,
  sortByDate,
  type ArchiveText,
  type ImportSummary,
  type ImportedDay,
  type ImportedVitals,
} from "./types";

// Reads the Garmin Connect "Export Your Data" zip (garmin.com > Account >
// Data Management). Garmin doesn't document it; the layout below follows real
// exports as other open-source importers describe them:
//   DI_CONNECT/DI-Connect-Aggregator/UDSFile_*.json      daily steps, active kcal, resting HR
//   DI_CONNECT/DI-Connect-Wellness/*_sleepData.json      nights, credited to the wake-up date
//   DI_CONNECT/DI-Connect-Wellness/*healthStatusData*.json  overnight HRV (RMSSD)
//   DI_CONNECT/DI-Connect-Fitness/*summarizedActivities*.json  breathwork and meditation sessions
// Everything else (FIT files, uploaded recordings, settings) is skipped.

const KINDS = [
  ["uds", /udsfile[^/]*\.json$/i],
  ["sleep", /sleepdata[^/]*\.json$/i],
  ["health", /healthstatusdata[^/]*\.json$/i],
  ["activities", /summarizedactivities[^/]*\.json$/i],
] as const;
type Kind = (typeof KINDS)[number][0];

export const garminWanted = (path: string) => KINDS.some(([, pattern]) => pattern.test(path));
const kindOf = (path: string): Kind | null => KINDS.find(([, pattern]) => pattern.test(path))?.[0] ?? null;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** The records in a file, whether it's a bare list or wrapped like [{ "summarizedActivitiesExport": [...] }]. */
function records(text: string): Json[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.flatMap((item) => {
    if (!isObject(item)) return [];
    const values = Object.values(item);
    if (values.length === 1 && Array.isArray(values[0])) return values[0].filter(isObject);
    return [item];
  });
}

const months: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

/** calendarDate is "2026-11-20", { "date": "Nov 20, 2026 12:00:00 AM" } in older exports, or epoch ms. */
export function garminDate(value: unknown): string | null {
  if (typeof value === "string") {
    const iso = value.slice(0, 10);
    if (isDate(iso)) return iso;
    const match = /^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4})/.exec(value.trim());
    const month = match && months[match[1].toLowerCase()];
    if (match && month) {
      const date = `${match[3]}-${month}-${match[2].padStart(2, "0")}`;
      return isDate(date) ? date : null;
    }
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value).toISOString().slice(0, 10);
  if (isObject(value)) return garminDate(value.date);
  return null;
}

/** Garmin's startTimeLocal is the wall-clock time written as if it were UTC, in epoch ms. */
const localDateOf = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? new Date(value).toISOString().slice(0, 10)
    : typeof value === "string" && isDate(value.slice(0, 10))
      ? value.slice(0, 10)
      : null;

const typeKey = (value: unknown) =>
  (typeof value === "string" ? value : isObject(value) && typeof value.typeKey === "string" ? value.typeKey : "").toLowerCase();

const BREATHING_TYPES = new Set(["breathwork", "meditation"]);

export function collectGarmin(files: ArchiveText[]): ImportSummary {
  const days = new Map<string, ImportedDay>();
  const day = (date: string) => {
    let entry = days.get(date);
    if (!entry) days.set(date, (entry = { date, steps: null, moveCalories: null, restMinutes: null, breatheMinutes: null }));
    return entry;
  };
  const vitals = new Map<string, ImportedVitals>();
  const vital = (date: string) => {
    let entry = vitals.get(date);
    if (!entry) vitals.set(date, (entry = { date, hrv: null, restingHeartRate: null }));
    return entry;
  };
  let notWorn = 0;
  const sessions = new Map<string, { id: string; name: string; durationMinutes: number }[]>();

  for (const file of files) {
    const kind = kindOf(file.path);
    for (const record of kind ? records(file.text) : []) {
      if (kind === "uds") {
        const date = garminDate(record.calendarDate);
        if (!date) continue;
        const steps = count(num(record.totalSteps));
        const kcal = count(num(record.activeKilocalories));
        // A day with no steps and no active calories means the watch wasn't worn, not a day of rest.
        if (steps || kcal) {
          const entry = day(date);
          entry.steps = steps;
          entry.moveCalories = kcal;
        } else if (steps === 0 || kcal === 0) {
          notWorn++;
        }
        const resting = inRange(num(record.restingHeartRate) ?? num(record.currentDayRestingHeartRate), RESTING_HR_RANGE);
        if (resting !== null) vital(date).restingHeartRate = resting;
      } else if (kind === "sleep") {
        const date = garminDate(record.calendarDate);
        const seconds = ["deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds"]
          .map((key) => num(record[key]) ?? 0)
          .reduce((sum, value) => sum + Math.max(0, value), 0);
        // Garmin's own day for a night is the morning you wake up, the same as Baseline's.
        if (date && seconds > 0) day(date).restMinutes = Math.min(Math.round(seconds / 60), MAX_MINUTES);
      } else if (kind === "health") {
        const date = garminDate(record.calendarDate);
        const metrics = Array.isArray(record.metrics) ? record.metrics.filter(isObject) : [];
        const hrv = inRange(num(metrics.find((metric) => metric.type === "HRV")?.value), HRV_RANGE);
        if (date && hrv !== null) vital(date).hrv = hrv;
      } else if (kind === "activities") {
        if (!BREATHING_TYPES.has(typeKey(record.activityType))) continue;
        const date = localDateOf(record.startTimeLocal);
        const minutes = count((num(record.duration) ?? 0) / 60_000, MAX_MINUTES);
        if (!date || !minutes) continue;
        const name = typeof record.name === "string" && record.name.trim() ? record.name.trim().slice(0, 120) : "Breathwork";
        const list = sessions.get(date) ?? [];
        list.push({ id: String(record.activityId ?? `${date}-${list.length}`), name, durationMinutes: minutes });
        sessions.set(date, list);
      }
    }
  }

  for (const [date, list] of sessions) {
    const total = list.reduce((sum, session) => sum + session.durationMinutes, 0);
    if (total > MAX_MINUTES) continue;
    const entry = day(date);
    entry.breatheMinutes = total;
    entry.breathworkSessions = list;
    entry.detail = plural(list.length, "session");
  }

  const notes: string[] = [];
  if (notWorn) notes.push(`${plural(notWorn, "day")} had no steps or active calories (the watch probably wasn't worn), so those totals were left blank.`);
  return {
    days: sortByDate(days.values()).filter((entry) =>
      entry.steps !== null || entry.moveCalories !== null || entry.restMinutes !== null || entry.breatheMinutes !== null,
    ),
    vitals: sortByDate(vitals.values()),
    notes,
  };
}
