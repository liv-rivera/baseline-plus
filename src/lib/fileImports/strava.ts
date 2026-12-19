import type { Activity } from "@/types/metrics";
import { cellNumber, parseCsv } from "./csv";
import { MAX_MINUTES, count, plural, sortByDate, type ArchiveText, type ImportSummary, type ImportedDay } from "./types";

// Reads activities.csv from the Strava archive (strava.com > Settings > My
// Account > Download or Delete Your Account > Request Your Archive). Each
// workout's calories go toward Move for the day it happened, and the workouts
// show up as the day's Move breakdown. Strava doesn't count steps, sleep or
// all-day calories, so those stay blank. Notes on the file:
// - "Activity Date" is UTC, written like "Nov 29, 2026, 1:37:25 PM" (ISO in
//   some exports). It's moved into the person's time zone to pick the day.
// - Newer archives repeat some column names (Elapsed Time, Distance); the
//   time columns are in seconds either way.

export const stravaWanted = (path: string) => /(^|\/)activities\.csv$/i.test(path);

const months: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Strava's "Nov 29, 2026, 1:37:25 PM" (UTC), or an ISO timestamp. */
export function parseStravaDate(value: string): Date | null {
  const text = value.trim();
  const match = /^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?$/i.exec(text);
  if (match) {
    const month = months[match[1].toLowerCase()];
    if (month === undefined) return null;
    let hour = Number(match[4]) % (match[7] ? 12 : 24);
    if (match[7]?.toUpperCase() === "PM") hour += 12;
    const ms = Date.UTC(Number(match[3]), month, Number(match[2]), hour, Number(match[5]), Number(match[6] ?? 0));
    return Number.isFinite(ms) ? new Date(ms) : null;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text)) {
    const iso = text.replace(" ", "T");
    const ms = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`);
    return Number.isFinite(ms) ? new Date(ms) : null;
  }
  return null;
}

export const localDate = (instant: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);

const firstNumber = (cells: string[]) => {
  for (const cell of cells) {
    const value = cellNumber(cell);
    if (value !== null) return value;
  }
  return null;
};

export function collectStrava(
  files: ArchiveText[],
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): ImportSummary {
  const file = files.find((candidate) => stravaWanted(candidate.path));
  if (!file) return { days: [], vitals: [], notes: [] };
  const { rows, all } = parseCsv(file.text);

  const byDay = new Map<string, { counted: Activity[]; without: number }>();
  let unreadableDates = 0;
  let withoutCalories = 0;
  for (const row of rows) {
    const instant = parseStravaDate(row["Activity Date"] ?? "");
    if (!instant) {
      unreadableDates++;
      continue;
    }
    const date = localDate(instant, timeZone);
    const entry = byDay.get(date) ?? { counted: [], without: 0 };
    byDay.set(date, entry);
    const calories = count(firstNumber(all(row, "Calories")));
    if (!calories) {
      entry.without++;
      withoutCalories++;
      continue;
    }
    const seconds = firstNumber(all(row, "Moving Time")) || firstNumber(all(row, "Elapsed Time")) || 0;
    const name = (row["Activity Name"] || row["Activity Type"] || "Workout").slice(0, 120);
    entry.counted.push({
      id: row["Activity ID"] || `${date}-${entry.counted.length}`,
      name,
      durationMinutes: count(seconds / 60, MAX_MINUTES) ?? 0,
      calories,
    });
  }

  const days: ImportedDay[] = [];
  for (const [date, { counted, without }] of byDay) {
    if (!counted.length) continue;
    days.push({
      date,
      steps: null,
      moveCalories: counted.reduce((sum, activity) => sum + activity.calories, 0),
      restMinutes: null,
      breatheMinutes: null,
      activities: counted,
      detail: plural(counted.length, "workout") + (without ? ` (+${without} without calories)` : ""),
    });
  }

  const notes: string[] = [];
  if (withoutCalories)
    notes.push(
      `${plural(withoutCalories, "workout")} had no calories in Strava, so ${withoutCalories === 1 ? "it isn't" : "they aren't"} counted toward Move.`,
    );
  if (unreadableDates) notes.push(`${plural(unreadableDates, "row")} had a date this importer couldn't read and ${unreadableDates === 1 ? "was" : "were"} left out.`);
  return { days: sortByDate(days), vitals: [], notes };
}
