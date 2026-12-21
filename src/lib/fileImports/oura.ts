import { cellNumber, parseCsv } from "./csv";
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

// Reads the Oura data export (membership.ouraring.com > Export data). It's a
// zip of one file per Oura API v2 data type, CSV with ";" or "," between
// columns (JSON in some exports), with the API's field names:
//   dailyactivity   day, steps, active_calories
//   sleepmodel      day, type, total_sleep_duration (s), average_hrv (ms, RMSSD), lowest_heart_rate
//   session         day, type, start_datetime, end_datetime (breathing and meditation sessions)
// Oura files a night under the day you wake up, the same as Baseline. Its
// resting heart rate is the lowest heart rate of the main sleep, and HRV the
// main sleep's average, which is what the Oura app shows.

type Kind = "activity" | "sleep" | "session";

/** "dailyactivity.csv", "oura_sleepmodel.json", "Sleep periods.csv" … → which data it is. */
export function ouraKind(path: string): Kind | null {
  const match = /([^/]+)\.(csv|json)$/i.exec(path);
  if (!match) return null;
  const name = match[1].toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^oura/, "").replace(/s$/, "");
  if (name === "dailyactivity") return "activity";
  if (name === "sleepmodel" || name === "sleep" || name === "sleepperiod") return "sleep";
  if (name === "session") return "session";
  return null;
}

export const ouraWanted = (path: string) => ouraKind(path) !== null && !/(^|\/)(__MACOSX\/|\._)/.test(path);

type Row = { get: (key: string) => string | undefined; number: (key: string) => number | null };

function rowsOf(file: ArchiveText): Row[] {
  if (/\.json$/i.test(file.path)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(file.text);
    } catch {
      return [];
    }
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { data?: unknown }).data)
        ? (parsed as { data: unknown[] }).data
        : [];
    return list
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({
        get: (key) => (typeof item[key] === "string" ? (item[key] as string) : undefined),
        number: (key) => (typeof item[key] === "number" && Number.isFinite(item[key]) ? (item[key] as number) : cellNumber(String(item[key] ?? ""))),
      }));
  }
  const { rows, delimiter } = parseCsv(file.text);
  return rows.map((row) => ({ get: (key) => row[key] || undefined, number: (key) => cellNumber(row[key], delimiter) }));
}

/** The local date on an ISO timestamp with its offset, like "2026-11-20T22:41:00-08:00". */
const isoDay = (value: string | undefined) => (value && isDate(value.slice(0, 10)) ? value.slice(0, 10) : null);

const BREATHING = new Set(["breathing", "meditation"]);

export function collectOura(files: ArchiveText[]): ImportSummary {
  const days = new Map<string, ImportedDay>();
  const day = (date: string) => {
    let entry = days.get(date);
    if (!entry) days.set(date, (entry = { date, steps: null, moveCalories: null, restMinutes: null, breatheMinutes: null }));
    return entry;
  };
  const nights = new Map<string, { seconds: number; main: Row; mainSeconds: number }>();
  const sessions = new Map<string, { id: string; name: string; durationMinutes: number }[]>();
  let notWorn = 0;

  for (const file of files) {
    const kind = ouraKind(file.path);
    if (!kind) continue;
    for (const row of rowsOf(file)) {
      if (kind === "activity") {
        const date = isoDay(row.get("day"));
        if (!date) continue;
        const steps = count(row.number("steps"));
        const kcal = count(row.number("active_calories"));
        if (!steps && !kcal) {
          notWorn++;
          continue;
        }
        const entry = day(date);
        entry.steps = steps;
        entry.moveCalories = kcal;
      } else if (kind === "sleep") {
        const type = (row.get("type") ?? "").toLowerCase();
        // Rest mode periods and deleted sleeps aren't sleep.
        if (type === "rest" || type === "deleted") continue;
        const date = isoDay(row.get("day"));
        const seconds = row.number("total_sleep_duration");
        if (!date || seconds === null || seconds <= 0) continue;
        const night = nights.get(date);
        if (!night) nights.set(date, { seconds, main: row, mainSeconds: seconds });
        else {
          night.seconds += seconds;
          if (seconds > night.mainSeconds) Object.assign(night, { main: row, mainSeconds: seconds });
        }
      } else {
        const type = (row.get("type") ?? "").toLowerCase();
        if (!BREATHING.has(type)) continue;
        const start = Date.parse(row.get("start_datetime") ?? "");
        const end = Date.parse(row.get("end_datetime") ?? "");
        const date = isoDay(row.get("day")) ?? isoDay(row.get("start_datetime"));
        const minutes = Number.isFinite(start) && Number.isFinite(end) ? count((end - start) / 60_000, MAX_MINUTES) : null;
        if (!date || !minutes) continue;
        const list = sessions.get(date) ?? [];
        list.push({
          id: row.get("id") ?? `${date}-${list.length}`,
          name: type === "meditation" ? "Meditation" : "Breathing",
          durationMinutes: minutes,
        });
        sessions.set(date, list);
      }
    }
  }

  const vitals: ImportedVitals[] = [];
  for (const [date, night] of nights) {
    day(date).restMinutes = Math.min(Math.round(night.seconds / 60), MAX_MINUTES);
    const hrv = inRange(night.main.number("average_hrv"), HRV_RANGE);
    const resting = inRange(night.main.number("lowest_heart_rate"), RESTING_HR_RANGE);
    if (hrv !== null || resting !== null) vitals.push({ date, hrv, restingHeartRate: resting });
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
  if (notWorn) notes.push(`${plural(notWorn, "day")} had no steps or active calories (the ring probably wasn't worn), so those totals were left blank.`);
  return { days: sortByDate(days.values()), vitals: sortByDate(vitals), notes };
}
