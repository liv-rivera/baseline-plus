import "server-only";
import {
  HRV_RANGE,
  MAX_MINUTES,
  RESTING_HR_RANGE,
  count,
  inRange,
  isDate,
  sortByDate,
  type ImportedDay,
  type ImportedVitals,
  type ImportSummary,
} from "@/lib/fileImports/types";
import { readJson, requestService, shiftDate, SyncError } from "./providers";

// Garmin Connect Personal API: read-only access to one person's own data with a key they
// create at connect.garmin.com. Garmin's terms only allow the key in tools its owner runs,
// so this is offered to the site owner alone. Paths follow Garmin's own client
// (github.com/garmin/connect-personal-api-python); field names follow open-source readers
// of the same endpoints, because Garmin's client doesn't describe the responses.

const BASE_URL = "https://personal.connectapi.garmin.com";
const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
/** The shortest range limit reported for these endpoints. */
const WINDOW_DAYS = 28;
const ACTIVITY_PAGE = 100;
const MAX_ACTIVITY_PAGES = 10;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const child = (value: unknown, key: string): unknown => (isObject(value) ? value[key] : undefined);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const objects = (value: unknown): Json[] => {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) throw new SyncError("unavailable");
  return value.filter(isObject);
};

/** Trades the personal key for an access token, which lasts up to a day. Also how a new key is checked. */
export async function garminToken(apiKey: string): Promise<string> {
  const response = await requestService(`${BASE_URL}${TOKEN_PATH}`, {
    method: "POST",
    headers: { Accept: "*/*", Authorization: `ApiKey ${apiKey}` },
  });
  const token = (await response.text().catch(() => "")).trim();
  if (!/^[\w.-]+$/.test(token)) throw new SyncError("unavailable");
  return token;
}

export type GarminResponses = { summaries: unknown; sleep: unknown; hrv: unknown; activities: unknown };

/** Turns one window of responses into days, by the same rules as the Garmin export reader. */
export function readGarmin(responses: GarminResponses[]): ImportSummary {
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

  for (const { summaries, sleep, hrv, activities } of responses) {
    for (const row of objects(child(summaries, "data"))) {
      if (!isDate(row.calendarDate)) continue;
      const steps = count(num(child(child(row.movement, "steps"), "value")));
      const kcal = count(num(child(row.calories, "burnedActive")));
      // No steps and no active calories means the watch wasn't worn.
      if (steps || kcal) Object.assign(day(row.calendarDate), { steps, moveCalories: kcal });
      const resting = inRange(num(child(row.heartRate, "restingValue")), RESTING_HR_RANGE);
      if (resting !== null) vital(row.calendarDate).restingHeartRate = resting;
    }
    for (const row of objects(sleep)) {
      const seconds = ["deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds"]
        .reduce((sum, key) => sum + Math.max(0, num(row[key]) ?? 0), 0);
      if (isDate(row.calendarDate) && seconds > 0)
        day(row.calendarDate).restMinutes = Math.min(Math.round(seconds / 60), MAX_MINUTES);
    }
    for (const row of objects(child(hrv, "hrvSummaries"))) {
      const value = inRange(num(row.lastNightAvg), HRV_RANGE);
      if (isDate(row.calendarDate) && value !== null) vital(row.calendarDate).hrv = value;
    }
    for (const row of objects(activities)) {
      const type = String(child(row.activityType, "typeKey") ?? "").toLowerCase();
      if (type !== "breathwork" && type !== "meditation") continue;
      const date = typeof row.startTimeLocal === "string" ? row.startTimeLocal.slice(0, 10) : null;
      const minutes = count((num(row.duration) ?? 0) / 60, MAX_MINUTES);
      if (!isDate(date) || !minutes) continue;
      const entry = day(date);
      const id = String(row.activityId ?? `${date}-${entry.breathworkSessions?.length ?? 0}`);
      if (entry.breathworkSessions?.some((session) => session.id === id)) continue;
      const total = (entry.breatheMinutes ?? 0) + minutes;
      if (total > MAX_MINUTES) continue;
      const name = typeof row.activityName === "string" && row.activityName.trim() ? row.activityName.trim().slice(0, 120) : "Breathwork";
      entry.breatheMinutes = total;
      entry.breathworkSessions = [...(entry.breathworkSessions ?? []), { id, name, durationMinutes: minutes }];
    }
  }
  return { days: sortByDate(days.values()), vitals: sortByDate(vitals.values()), notes: [] };
}

/** Reads the days from start to end, both included. */
export async function fetchGarmin(token: string, start: string, end: string): Promise<ImportSummary> {
  const get = async (path: string) =>
    readJson(await requestService(`${BASE_URL}${path}`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } }));
  const activitiesIn = async (from: string, to: string) => {
    const rows: Json[] = [];
    for (let page = 0; page < MAX_ACTIVITY_PAGES; page++) {
      const found = objects(await get(
        `/activitylist-service/activities/search/activities?start=${page * ACTIVITY_PAGE}&limit=${ACTIVITY_PAGE}&startDate=${from}&endDate=${to}`,
      ));
      rows.push(...found);
      if (found.length < ACTIVITY_PAGE) break;
    }
    return rows;
  };

  const responses: GarminResponses[] = [];
  for (let from = start; from <= end; from = shiftDate(from, WINDOW_DAYS)) {
    const last = shiftDate(from, WINDOW_DAYS - 1);
    const to = last < end ? last : end;
    const [summaries, sleep, hrv, activities] = await Promise.all([
      get(`/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`),
      get(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`),
      get(`/hrv-service/hrv/daily/${from}/${to}`),
      activitiesIn(from, to),
    ]);
    responses.push({ summaries, sleep, hrv, activities });
  }
  return readGarmin(responses);
}
