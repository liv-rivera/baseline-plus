// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cellNumber, parseCsv } from "./csv";
import { collectGarmin, garminDate, garminWanted } from "./garmin";
import { collectOura, ouraKind, ouraWanted } from "./oura";
import { collectStrava, parseStravaDate, stravaWanted } from "./strava";
import type { ArchiveText } from "./types";

const fixtures = path.join(__dirname, "..", "..", "test", "fixtures");

/** Every file under a fixture folder, with its path relative to the folder, like a picked export. */
function fixtureFiles(name: string): ArchiveText[] {
  const root = path.join(fixtures, name);
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const full = path.join(dir, entry);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  return walk(root).map((full) => ({ path: path.relative(root, full).split(path.sep).join("/"), text: readFileSync(full, "utf8") }));
}

describe("parseCsv", () => {
  it("picks the delimiter, keeps quoted commas and numbers repeated column names", () => {
    const table = parseCsv('\uFEFFName,Time,Note,Time\nRun,30,"easy, flat",31\n');
    expect(table.delimiter).toBe(",");
    expect(table.rows).toEqual([{ Name: "Run", Time: "30", Note: "easy, flat", "Time#2": "31" }]);
    expect(table.all(table.rows[0], "Time")).toEqual(["30", "31"]);
    expect(parseCsv("day;steps\n2026-11-18;100\n").rows).toEqual([{ day: "2026-11-18", steps: "100" }]);
  });

  it("reads numbers, decimal commas in semicolon files, and empty cells", () => {
    expect(cellNumber("355,5", ";")).toBe(355.5);
    expect(cellNumber("1,234")).toBe(1234);
    expect(cellNumber("712.0")).toBe(712);
    expect(cellNumber("")).toBeNull();
    expect(cellNumber("None")).toBeNull();
    expect(cellNumber("abc")).toBeNull();
  });
});

describe("Garmin", () => {
  it("only asks for the daily summary, sleep, health status and activity list files", () => {
    expect(garminWanted("DI_CONNECT/DI-Connect-Aggregator/UDSFile_2026-01-01_2026-04-11.json")).toBe(true);
    expect(garminWanted("DI_CONNECT/DI-Connect-Wellness/123_sleepData.json")).toBe(true);
    expect(garminWanted("DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part1.zip")).toBe(false);
    expect(garminWanted("DI_CONNECT/DI-Connect-User/user_profile.json")).toBe(false);
  });

  it("reads the date shapes Garmin has used", () => {
    expect(garminDate("2026-11-20")).toBe("2026-11-20");
    expect(garminDate({ date: "Sep 2, 2026 12:00:00 AM" })).toBe("2026-09-02");
    expect(garminDate(Date.UTC(2026, 10, 20))).toBe("2026-11-20");
    expect(garminDate("someday")).toBeNull();
  });

  it("turns the export into daily totals and heart readings", () => {
    const summary = collectGarmin(fixtureFiles("garmin"));
    expect(summary.days).toEqual([
      { date: "2026-11-18", steps: 9120, moveCalories: 512, restMinutes: 435, breatheMinutes: null },
      {
        date: "2026-11-20",
        steps: 14003,
        moveCalories: 801,
        restMinutes: null,
        breatheMinutes: 15,
        breathworkSessions: [
          { id: "111", name: "Evening Breathwork", durationMinutes: 10 },
          { id: "113", name: "Meditation", durationMinutes: 5 },
        ],
        detail: "2 sessions",
      },
      { date: "2026-11-21", steps: 4211, moveCalories: 190, restMinutes: 380, breatheMinutes: null },
    ]);
    // The resting heart rate of 400 on the 21st is a glitch and is left out.
    expect(summary.vitals).toEqual([
      { date: "2026-11-18", hrv: 61, restingHeartRate: 52 },
      { date: "2026-11-20", hrv: null, restingHeartRate: 54 },
      { date: "2026-11-21", hrv: 48.5, restingHeartRate: null },
    ]);
    expect(summary.notes).toEqual([
      "1 day had no steps or active calories (the watch probably wasn't worn), so those totals were left blank.",
    ]);
  });

  it("skips files that aren't valid JSON", () => {
    const summary = collectGarmin([{ path: "DI_CONNECT/DI-Connect-Aggregator/UDSFile_x.json", text: "{not json" }]);
    expect(summary.days).toEqual([]);
  });
});

describe("Strava", () => {
  it("finds activities.csv anywhere in the archive", () => {
    expect(stravaWanted("export_12345/activities.csv")).toBe(true);
    expect(stravaWanted("activities.csv")).toBe(true);
    expect(stravaWanted("export_12345/activities/123.fit.gz")).toBe(false);
  });

  it("reads Strava's UTC dates and ISO dates", () => {
    expect(parseStravaDate("Nov 18, 2026, 2:05:10 PM")?.toISOString()).toBe("2026-11-18T14:05:10.000Z");
    expect(parseStravaDate("Nov 18, 2026, 12:05:10 AM")?.toISOString()).toBe("2026-11-18T00:05:10.000Z");
    expect(parseStravaDate("2026-11-18 14:05:10")?.toISOString()).toBe("2026-11-18T14:05:10.000Z");
    expect(parseStravaDate("2026-11-18T14:05:10+01:00")?.toISOString()).toBe("2026-11-18T13:05:10.000Z");
    expect(parseStravaDate("not a date")).toBeNull();
  });

  it("files workouts under the local day and sums their calories into Move", () => {
    const summary = collectStrava(fixtureFiles("strava"), "America/Los_Angeles");
    expect(summary.days).toEqual([
      {
        date: "2026-11-18",
        steps: null,
        moveCalories: 1167,
        restMinutes: null,
        breatheMinutes: null,
        activities: [
          { id: "16000000001", name: "Morning Run", durationMinutes: 50, calories: 712 },
          { id: "16000000002", name: "Late Spin", durationMinutes: 44, calories: 455 },
        ],
        detail: "2 workouts",
      },
      {
        date: "2026-11-19",
        steps: null,
        moveCalories: 301,
        restMinutes: null,
        breatheMinutes: null,
        activities: [{ id: "16000000004", name: "Evening Ride", durationMinutes: 29, calories: 301 }],
        detail: "1 workout (+1 without calories)",
      },
    ]);
    expect(summary.notes).toEqual([
      "1 workout had no calories in Strava, so it isn't counted toward Move.",
      "1 row had a date this importer couldn't read and was left out.",
    ]);
  });

  it("uses the time zone to pick the day", () => {
    const utc = collectStrava(fixtureFiles("strava"), "UTC");
    expect(utc.days.map((day) => [day.date, day.moveCalories])).toEqual([
      ["2026-11-18", 712],
      ["2026-11-19", 756],
    ]);
  });
});

describe("Oura", () => {
  it("knows its files by name, with or without an oura prefix", () => {
    expect(ouraKind("oura_export/dailyactivity.csv")).toBe("activity");
    expect(ouraKind("Oura_SleepModel.json")).toBe("sleep");
    expect(ouraKind("sessions.csv")).toBe("session");
    expect(ouraKind("dailyreadiness.csv")).toBeNull();
    expect(ouraWanted("__MACOSX/._dailyactivity.csv")).toBe(false);
  });

  it("turns the export into daily totals and heart readings", () => {
    const summary = collectOura(fixtureFiles("oura"));
    expect(summary.days).toEqual([
      {
        date: "2026-11-18",
        steps: 10240,
        moveCalories: 530,
        restMinutes: 446,
        breatheMinutes: 17,
        breathworkSessions: [
          { id: "m1", name: "Meditation", durationMinutes: 12 },
          { id: "m2", name: "Breathing", durationMinutes: 5 },
        ],
        detail: "2 sessions",
      },
      { date: "2026-11-20", steps: 7210, moveCalories: 356, restMinutes: 390, breatheMinutes: null },
    ]);
    // HRV and resting heart rate come from the longest sleep, not the nap; rest mode is ignored.
    expect(summary.vitals).toEqual([
      { date: "2026-11-18", hrv: 71, restingHeartRate: 49 },
      { date: "2026-11-20", hrv: null, restingHeartRate: 52 },
    ]);
    expect(summary.notes).toEqual([
      "1 day had no steps or active calories (the ring probably wasn't worn), so those totals were left blank.",
    ]);
  });

  it("reads the same data as JSON in the API's shape", () => {
    const summary = collectOura([
      { path: "dailyactivity.json", text: JSON.stringify({ data: [{ day: "2026-11-18", steps: 500, active_calories: 40 }] }) },
      {
        path: "sleepmodel.json",
        text: JSON.stringify([{ day: "2026-11-18", type: "long_sleep", total_sleep_duration: 27000, average_hrv: 66, lowest_heart_rate: 50 }]),
      },
    ]);
    expect(summary.days).toEqual([{ date: "2026-11-18", steps: 500, moveCalories: 40, restMinutes: 450, breatheMinutes: null }]);
    expect(summary.vitals).toEqual([{ date: "2026-11-18", hrv: 66, restingHeartRate: 50 }]);
  });
});
