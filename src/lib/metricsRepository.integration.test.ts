import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { DailyMetrics } from "@/types/metrics";
import { collectAppleHealthXml } from "./appleHealth/collector";

// Requires a reachable Postgres instance via DATABASE_URL (see .github/workflows/ci.yml's test-integration job).
const databaseUrl = process.env.DATABASE_URL;

const migrationFiles = [
  "001_initial_schema.sql",
  "002_provider_data_foundation.sql",
  "003_minimize_webhook_storage.sql",
  "004_auth.sql",
  "005_optional_readiness.sql",
  "006_check_ins.sql",
  "007_apple_health_source.sql",
  "008_check_in_fields.sql",
  "009_beta_invites.sql",
  "010_check_in_faces_and_fluid_units.sql",
  "011_auth_rate_limits.sql",
  "012_profile_photos.sql",
  "013_garmin_strava_oura_sources.sql",
  "014_device_sync.sql",
  "015_imported_symptoms_and_workouts.sql",
  "016_check_in_reminder.sql",
  "017_about_you.sql",
  "018_analysis_results.sql",
  "019_beta_requests.sql",
  "020_usage_counts.sql",
  "021_fluid_goal.sql",
  "023_event_plans.sql",
  "024_coach_notes.sql",
  "025_planned_workouts.sql",
  "026_calendar_workouts.sql",
];

const makeMetric = (
  date: string,
  overrides: Partial<DailyMetrics> = {},
): DailyMetrics => ({
  date,
  steps: 1000,
  moveCalories: 200,
  restMinutes: 30,
  breatheMinutes: 10,
  readinessScore: 80,
  activities: [{ id: "a1", name: "Walk", durationMinutes: 20, calories: 200 }],
  stepActivities: [
    { id: "s1", name: "Walk", durationMinutes: 20, steps: 1000 },
  ],
  restPeriods: [{ id: "r1", name: "Nap", durationMinutes: 30 }],
  breathworkSessions: [{ id: "b1", name: "Breathe", durationMinutes: 10 }],
  ...overrides,
});

describe.runIf(databaseUrl)("metricsRepository (integration)", () => {
  let pool: Pool;
  let userId: string;
  const legacyUser = randomUUID();

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    pool = new Pool({ connectionString: databaseUrl });

    for (const file of migrationFiles) {
      const sql = readFileSync(
        path.join(__dirname, "..", "..", "database", "migrations", file),
        "utf8",
      );
      if (file === "005_optional_readiness.sql") {
        await pool.query(
          "INSERT INTO users (id, email, display_name) VALUES ($1, $2, 'Legacy')",
          [legacyUser, legacyUser + "@example.test"],
        );
        await pool.query(
          "INSERT INTO daily_metrics (id, user_id, metric_date, steps, move_calories, rest_minutes, breathwork_minutes, readiness_score) VALUES ($1, $2, '2026-09-01', 23, 12, 0, 0, 0)",
          [randomUUID(), legacyUser],
        );
      }
      await pool.query(sql);
    }
    await pool.query(
      readFileSync(
        path.join(__dirname, "..", "..", "database", "seed.sql"),
        "utf8",
      ),
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    userId = randomUUID();
    await pool.query(
      "INSERT INTO users (id, email, display_name) VALUES ($1, $2, $3)",
      [userId, `${userId}@example.com`, "Test User"],
    );
  });

  function entry(values: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(values)) form.set(key, value);
    return form;
  }

  it("deletes all of one person's records but keeps their account", async () => {
    const { insertDailyMetrics, readDailyMetrics } = await import("./metricsRepository");
    const { changeDay } = await import("./journal");
    const { deleteAllRecords } = await import("./deleteAllData");
    const otherUser = randomUUID();
    await pool.query(
      "INSERT INTO users (id, email, display_name) VALUES ($1, $2, 'Other')",
      [otherUser, `${otherUser}@example.com`],
    );
    await insertDailyMetrics(userId, [makeMetric("2026-10-01"), makeMetric("2026-10-02")]);
    await insertDailyMetrics(otherUser, [makeMetric("2026-10-01")]);
    expect(
      await changeDay(userId, entry({ date: "2026-10-01", action: "context", energy: "3", note: "" })),
    ).toBe("Saved.");

    expect(await deleteAllRecords(userId)).toEqual({ days: 2 });

    expect(await readDailyMetrics(userId)).toEqual([]);
    const leftovers = await pool.query(
      `SELECT (SELECT count(*) FROM daily_check_ins WHERE user_id=$1)::int AS check_ins,
              (SELECT count(*) FROM metric_contributions c JOIN daily_metrics m ON m.id=c.daily_metric_id WHERE m.user_id=$1)::int AS contributions,
              (SELECT count(*) FROM check_in_answers WHERE user_id=$1)::int AS answers,
              (SELECT count(*) FROM check_in_fields WHERE user_id=$1)::int AS fields,
              (SELECT count(*) FROM users WHERE id=$1)::int AS account`,
      [userId],
    );
    // The check-in setup (which fields to ask) stays, like the account; the answers go.
    expect(leftovers.rows[0]).toEqual({ check_ins: 0, contributions: 0, answers: 0, fields: 3, account: 1 });
    expect(await readDailyMetrics(otherUser)).toHaveLength(1);
  });

  it("asks new accounts the sign-up questions once, and Delete all data clears the answers", async () => {
    const { needsWelcome, readAboutYou, saveAboutYou, skipAboutYou } = await import("./aboutYouRepository");
    const { NO_ANSWERS } = await import("./aboutYou");
    const { deleteAllRecords } = await import("./deleteAllData");
    const answers = {
      birthYear: 1994,
      conditions: ["pots", "migraine"],
      otherConditions: "Fixture only",
      goals: ["avoid-flares"],
      activities: ["yoga"],
      exerciseFrequency: "varies",
    };
    expect(await needsWelcome(userId)).toBe(true);
    // An account that already has records isn't interrupted.
    expect(await needsWelcome(legacyUser)).toBe(false);
    expect(await readAboutYou(userId)).toEqual(NO_ANSWERS);

    await skipAboutYou(userId);
    expect(await needsWelcome(userId)).toBe(false);
    await saveAboutYou(userId, answers);
    // Skipping later never wipes saved answers.
    await skipAboutYou(userId);
    expect(await readAboutYou(userId)).toEqual(answers);
    expect(await readAboutYou(legacyUser)).toEqual(NO_ANSWERS);

    await deleteAllRecords(userId);
    expect(await readAboutYou(userId)).toEqual(NO_ANSWERS);
    expect(await needsWelcome(userId)).toBe(false);
  });

  it("keeps each person's event plans to themselves, exports them and deletes them with the rest", async () => {
    const { addEventPlan, deleteEventPlan, listEventPlans, reviewEventPlan, updateEventPlan } = await import(
      "./eventPlansRepository"
    );
    const { deleteAllRecords } = await import("./deleteAllData");
    const ride = { name: "Lake ride", date: "2027-05-02", startTime: "08:30", place: "Harbour", plan: { heat: "Ice\nShade" } };
    const id = (await addEventPlan(userId, ride))!;
    await addEventPlan(userId, { ...ride, name: "Fun run", date: "2027-04-01", startTime: null, plan: {} });
    expect((await listEventPlans(userId)).map(({ name, startTime }) => [name, startTime])).toEqual([
      ["Fun run", null],
      ["Lake ride", "08:30"],
    ]);

    // Someone else's id, or one that isn't an id, changes nothing.
    expect(await updateEventPlan(legacyUser, id, { ...ride, name: "Mine now" })).toBe(false);
    expect(await reviewEventPlan(legacyUser, id, { outcome: "did", nextTime: "" })).toBe(false);
    expect(await deleteEventPlan(legacyUser, id)).toBe(false);
    expect(await deleteEventPlan(userId, "new")).toBe(false);
    expect(await listEventPlans(legacyUser)).toEqual([]);

    expect(await updateEventPlan(userId, id, { ...ride, plan: { rest: "Bench" } })).toBe(true);
    expect(await reviewEventPlan(userId, id, { outcome: "stopped", nextTime: "Start earlier" })).toBe(true);
    expect((await listEventPlans(userId))[1]).toEqual({
      id,
      ...ride,
      plan: { rest: "Bench" },
      outcome: "stopped",
      nextTime: "Start earlier",
    });

    expect(await deleteEventPlan(userId, id)).toBe(true);
    expect(await listEventPlans(userId)).toHaveLength(1);
    await deleteAllRecords(userId);
    expect(await listEventPlans(userId)).toEqual([]);
  });

  it("keeps each person's planned workouts to themselves, never makes one longer, and deletes them with the rest", async () => {
    const { addWorkout, changeWorkouts, copyWeekBefore, deleteWorkout, listWorkouts, updateWorkout } = await import(
      "./weekPlanRepository"
    );
    const { WEEK_LIMITS } = await import("./weekPlan");
    const { deleteAllRecords } = await import("./deleteAllData");
    const monday = "2026-12-28";
    const run = { date: "2026-12-30", activity: "run" as const, name: "", minutes: 45, hard: false };
    const ride = { date: "2026-12-31", activity: "ride" as const, name: "Hilly ride", minutes: 60, hard: true };
    const list = () => listWorkouts(userId, monday);
    expect(await addWorkout(userId, ride)).toBe(true);
    expect(await addWorkout(userId, run)).toBe(true);
    const [first, second] = await list();
    expect(first).toEqual({ id: first.id, ...run, done: false, calendar: false, lighter: null });
    expect(second).toEqual({ id: second.id, ...ride, done: false, calendar: false, lighter: null });

    // Someone else can't see or change them.
    expect(await listWorkouts(legacyUser, monday)).toEqual([]);
    expect(await updateWorkout(legacyUser, first.id, { ...run, name: "Mine" })).toBe(false);
    expect(await deleteWorkout(legacyUser, first.id)).toBe(false);
    expect(await changeWorkouts(legacyUser, [{ id: first.id, done: true }])).toBe(false);
    expect(await copyWeekBefore(legacyUser, "2027-01-04")).toBe(false);

    const bike = { title: "An easy indoor bike", minutes: 30 };
    const rest = { title: "Rest", minutes: 0 };
    // One that would be longer than planned stops them all.
    expect(
      await changeWorkouts(userId, [
        { id: first.id, lighter: bike },
        { id: second.id, lighter: { title: "Easy ride", minutes: 61 } },
      ]),
    ).toBe(false);
    expect((await list()).map(({ lighter }) => lighter)).toEqual([null, null]);
    expect(await changeWorkouts(userId, [{ id: first.id, lighter: bike }, { id: second.id, lighter: rest }])).toBe(true);
    // Marking one done leaves its lighter version alone.
    expect(await changeWorkouts(userId, [{ id: first.id, done: true }])).toBe(true);
    expect((await list()).map(({ lighter, done }) => [lighter, done])).toEqual([[bike, true], [rest, false]]);

    // Moving it keeps the lighter version. Planning less than that drops it.
    await updateWorkout(userId, first.id, { ...run, date: "2026-12-29" });
    expect((await list())[0]).toMatchObject({ date: "2026-12-29", lighter: bike });
    await updateWorkout(userId, first.id, { ...run, minutes: 20 });
    expect((await list())[0]).toMatchObject({ minutes: 20, lighter: null });

    // The next week starts from what was first planned, once.
    expect(await copyWeekBefore(userId, "2027-01-04")).toBe(true);
    expect(await copyWeekBefore(userId, "2027-01-04")).toBe(false);
    expect((await listWorkouts(userId, "2027-01-04")).map(({ date, name, lighter, done }) => [date, name, lighter, done])).toEqual([
      ["2027-01-06", "", null, false],
      ["2027-01-07", "Hilly ride", null, false],
    ]);

    expect(await changeWorkouts(userId, [{ id: second.id, lighter: null }])).toBe(true);
    expect((await list())[1].lighter).toBeNull();
    for (let n = 1; n < WEEK_LIMITS.perDay; n++) expect(await addWorkout(userId, run)).toBe(true);
    expect(await addWorkout(userId, run)).toBe(false);
    await deleteAllRecords(userId);
    expect(await list()).toEqual([]);
  });

  it("keeps the week in step with a calendar, without undoing what the person changed", async () => {
    const { connectCalendar, disconnectCalendar, saveCalendar } = await import("./weekCalendarRepository");
    const { changeWorkouts, copyWeekBefore, deleteWorkout, listWorkouts, updateWorkout } = await import("./weekPlanRepository");
    const { deleteAllRecords } = await import("./deleteAllData");
    const today = "2026-12-29";
    const run = { event: "a", date: "2026-12-30", activity: "run" as const, name: "Long run", minutes: 60, hard: true };
    const yoga = { event: "b", date: "2026-12-31", activity: "yoga" as const, name: "Yoga", minutes: 40, hard: false };
    const swim = { event: "c", date: "2027-01-02", activity: "swim" as const, name: "Swim", minutes: 30, hard: false };
    const list = () => listWorkouts(userId, "2026-12-28");
    const names = async () => (await list()).map(({ date, name }) => [date, name]);

    expect(await saveCalendar(userId, today, [run])).toBe(false);
    await connectCalendar(userId);
    await connectCalendar(userId);
    expect(await saveCalendar(userId, today, [run, yoga, swim])).toBe(true);
    expect(await saveCalendar(userId, today, [run, yoga, swim])).toBe(true);
    const [first, second] = await list();
    expect(first).toMatchObject({ activity: "run", name: "Long run", minutes: 60, hard: true, calendar: true });
    expect(await list()).toHaveLength(3);
    expect(await saveCalendar(legacyUser, today, [])).toBe(false);

    // A lighter version, an edit and a removal all outlive the next sync.
    const lighter = { title: "An easy, flat ride", minutes: 45 };
    await changeWorkouts(userId, [{ id: first.id, lighter }]);
    await updateWorkout(userId, second.id, { ...yoga, minutes: 25 });
    expect(await deleteWorkout(userId, (await list())[2].id)).toBe(true);
    await saveCalendar(userId, today, [run, yoga, swim]);
    expect((await list()).map(({ minutes, lighter }) => [minutes, lighter])).toEqual([[60, lighter], [25, null]]);

    // Moved in the calendar, with new ids. The lighter version goes with it, and what's gone goes.
    await saveCalendar(userId, today, [{ ...run, date: "2027-01-01" }, { ...swim, event: "d" }]);
    expect(await names()).toEqual([["2027-01-01", "Long run"]]);
    expect((await list())[0].lighter).toEqual(lighter);
    expect(await copyWeekBefore(userId, "2027-01-04")).toBe(false);

    // Done stays, whatever happens to the calendar.
    await saveCalendar(userId, today, [run, yoga]);
    await changeWorkouts(userId, [{ id: first.id, done: true }]);
    await disconnectCalendar(userId, today);
    expect(await names()).toEqual([["2026-12-30", "Long run"]]);
    expect(await saveCalendar(userId, today, [run])).toBe(false);

    await connectCalendar(userId);
    await deleteAllRecords(userId);
    expect(await list()).toEqual([]);
    expect(await saveCalendar(userId, today, [run])).toBe(false);
  });

  it("saves Apple Health heart readings by day and replaces them on a new import", async () => {
    const { saveVitals } = await import("./vitalsRepository");
    const read = (owner: string) =>
      pool.query(
        `SELECT local_date::text AS date, metric_key, value::float AS value, unit FROM daily_metric_aggregates
          WHERE user_id=$1 ORDER BY local_date, metric_key`,
        [owner],
      );
    expect(await saveVitals(userId, [])).toEqual({ saved: 0 });
    expect(
      await saveVitals(userId, [
        { date: "2026-11-01", hrv: 44.5, restingHeartRate: 58 },
        { date: "2026-11-02", hrv: null, restingHeartRate: 60 },
        { date: "2026-11-03", hrv: null, restingHeartRate: null },
      ]),
    ).toEqual({ saved: 2 });
    await saveVitals(userId, [{ date: "2026-11-01", hrv: 47, restingHeartRate: null }]);
    expect((await read(userId)).rows).toEqual([
      { date: "2026-11-01", metric_key: "hrv_sdnn", value: 47, unit: "ms" },
      { date: "2026-11-01", metric_key: "resting_heart_rate", value: 58, unit: "bpm" },
      { date: "2026-11-02", metric_key: "resting_heart_rate", value: 60, unit: "bpm" },
    ]);
    expect((await read(legacyUser)).rows).toEqual([]);
    const { deleteAllRecords } = await import("./deleteAllData");
    await deleteAllRecords(userId);
    expect((await read(userId)).rows).toEqual([]);
  });

  it("keeps one person's notes for a coach or doctor off until they turn them on, and deletes them with the rest", async () => {
    const { NO_NOTES } = await import("./coachNotes");
    const { readCoachNotes, saveCoachNotes } = await import("./coachNotesRepository");
    const { deleteAllRecords } = await import("./deleteAllData");
    const notes = { on: true, affects: "Dizzy when I stand", limits: "Heat", helps: "Salt", include: ["name" as const, "flares" as const] };

    expect(await readCoachNotes(userId)).toEqual(NO_NOTES);
    await saveCoachNotes(userId, notes);
    await saveCoachNotes(userId, { ...notes, on: false });
    // Turning them off keeps the text.
    expect(await readCoachNotes(userId)).toEqual({ ...notes, on: false });
    expect(await readCoachNotes(legacyUser)).toEqual(NO_NOTES);

    await deleteAllRecords(userId);
    expect(await readCoachNotes(userId)).toEqual(NO_NOTES);
  });

  it("saves imported symptoms, workouts and alerts once, apart from what the person entered", async () => {
    const { saveImportedSymptoms, saveImportedWorkouts, readImportedDetails, readImportedSymptoms } = await import("./importedDetails");
    const { readVitals, saveVitals } = await import("./vitalsRepository");
    const { deleteAllRecords } = await import("./deleteAllData");
    const today = new Date().toISOString().slice(0, 10);
    const workout = { date: today, startedAt: `${today}T07:00:00.000Z`, name: "Run", minutes: 32 };
    const vitals = { date: today, hrv: null, restingHeartRate: null };

    for (const severity of [2, 5]) {
      await saveImportedSymptoms(userId, [
        { date: today, symptom: "Dizziness", severity },
        { date: today, symptom: "Fatigue", severity: null },
      ]);
      // The second copy has no heart rate or distance, and doesn't clear the first one's.
      await saveImportedWorkouts(userId, [{ ...workout, minutes: 30 + severity, ...(severity === 2 && { distanceMeters: 5000, averageHeartRate: 151.3 }) }]);
      await saveVitals(userId, [{ ...vitals, highHeartRateAlerts: severity }], "apple_health");
    }
    expect(await readImportedDetails(userId)).toEqual({
      symptoms: [
        { date: today, symptom: "Dizziness", severity: 5 },
        { date: today, symptom: "Fatigue", severity: null },
      ],
      workouts: [{ ...workout, minutes: 35, distanceMeters: 5000, averageHeartRate: 151.3 }],
    });
    expect(await readImportedSymptoms(userId, today)).toEqual([
      { symptom: "Dizziness", severity: 5 },
      { symptom: "Fatigue", severity: null },
    ]);
    expect(await readVitals(userId)).toMatchObject([{ date: today, highHeartRateAlerts: 5 }]);
    expect(await readImportedDetails(legacyUser)).toEqual({ symptoms: [], workouts: [] });

    await deleteAllRecords(userId);
    expect(await readImportedDetails(userId)).toEqual({ symptoms: [], workouts: [] });
    expect(await readVitals(userId)).toEqual([]);
  });

  it("reminds once a day at the person's own hour, and not after a check-in", async () => {
    const push = await import("./reminders/push");
    const send = vi.spyOn(push, "sendPush").mockResolvedValue("sent");
    const { getReminderHour, removeReminder, saveReminder, sendDueReminders } = await import("./reminders/reminders");
    const phone = { endpoint: `https://web.push.apple.com/${userId}`, keys: { p256dh: "p".repeat(87), auth: "a".repeat(22) } };
    const nothing = { sent: 0, expired: 0, failed: 0 };
    // 8 PM on 20 November in Honolulu is 6 AM on the 21st in UTC.
    const at = (day: number, utcHour: number) => new Date(Date.UTC(2026, 10, day, utcHour, 25));
    try {
      expect(await saveReminder(userId, phone, 20, "Mars/Olympus")).toBe(false);
      expect(await getReminderHour(userId)).toBeNull();
      expect(await saveReminder(userId, phone, 20, "Pacific/Honolulu")).toBe(true);
      expect(await getReminderHour(userId)).toBe(20);

      expect(await sendDueReminders(at(21, 5))).toEqual(nothing);
      expect(await sendDueReminders(at(21, 6))).toEqual({ ...nothing, sent: 1 });
      expect(send).toHaveBeenLastCalledWith(phone, expect.objectContaining({ title: "How was today?" }));
      expect(await sendDueReminders(at(21, 6))).toEqual(nothing);
      expect(await sendDueReminders(at(21, 7))).toEqual(nothing);
      // The next day's 8 PM run never came, so the 9 PM one covers it.
      expect(await sendDueReminders(at(22, 7))).toEqual({ ...nothing, sent: 1 });
      await pool.query("INSERT INTO daily_check_ins (user_id, local_date, energy) VALUES ($1, '2026-11-22', 3)", [userId]);
      expect(await sendDueReminders(at(23, 6))).toEqual(nothing);

      send.mockResolvedValueOnce("gone");
      expect(await sendDueReminders(at(24, 6))).toEqual({ ...nothing, expired: 1 });
      expect((await pool.query("SELECT 1 FROM push_subscriptions WHERE user_id = $1", [userId])).rowCount).toBe(0);

      await saveReminder(userId, phone, 20, "Pacific/Honolulu");
      await removeReminder(legacyUser, phone.endpoint);
      expect(await getReminderHour(userId)).toBe(20);
      await removeReminder(userId, phone.endpoint);
      expect(await getReminderHour(userId)).toBeNull();
    } finally {
      send.mockRestore();
    }
  });

  it("keeps check-ins independent and rejects stale, conflicting and unconfirmed changes", async () => {
    const { changeDay, readDay } = await import("./journal");
    const date = "2026-11-02";
    const checkIn = {
      date,
      action: "context",
      energy: "2",
      note: "Fixture only",
    };
    expect(await changeDay(userId, entry(checkIn))).toBe("Saved.");
    const first = await readDay(userId, date);
    expect(first.metric).toBeUndefined();
    expect(first.checkIn).toMatchObject({ energy: 2, soreness: null });
    expect(await changeDay(userId, entry(checkIn))).toMatch(/Reload/);
    expect(
      await changeDay(
        legacyUser,
        entry({ ...checkIn, revision: first.checkIn.revision }),
      ),
    ).toMatch(/Reload/);
    expect(
      await changeDay(
        userId,
        entry({ ...checkIn, revision: first.checkIn.revision, energy: "3" }),
      ),
    ).toBe("Saved.");
    expect(
      await changeDay(
        userId,
        entry({ ...checkIn, revision: first.checkIn.revision }),
      ),
    ).toMatch(/Reload/);
    const totals = {
      date,
      action: "metric",
      steps: "0",
      calories: "0",
      rest: "20",
      breathe: "0",
    };
    expect(await changeDay(userId, entry(totals))).toBe("Saved.");
    const current = await readDay(userId, date);
    expect(current.metric).toMatchObject({ source: "manual", steps: 0 });
    expect(
      await changeDay(
        userId,
        entry({ ...totals, steps: "123", revision: current.metric.revision }),
      ),
    ).toBe("Saved.");
    const remove = {
      date,
      action: "delete-metric",
      revision: (await readDay(userId, date)).metric.revision,
    };
    expect(await changeDay(userId, entry(remove))).toMatch(/Confirm/);
    expect(await changeDay(userId, entry({ ...remove, confirm: "yes" }))).toBe(
      "Saved.",
    );
    expect((await readDay(userId, date)).checkIn.energy).toBe(3);
    expect(
      await changeDay(
        userId,
        entry({
          date,
          action: "delete-context",
          revision: current.checkIn.revision,
          confirm: "yes",
        }),
      ),
    ).toBe("Saved.");
    expect((await readDay(userId, date)).checkIn).toBeUndefined();
  });

  it("imports an Apple Health export twice without touching days already saved", async () => {
    const { insertNewDailyMetrics, readDailyMetrics, readMetricAverages } = await import("./metricsRepository");
    const { changeDay, readDay } = await import("./journal");
    const xml = readFileSync(path.join(__dirname, "..", "test", "fixtures", "apple-health", "export.xml"), "utf8");
    const toMetrics = (days: ReturnType<typeof collectAppleHealthXml>["days"]): DailyMetrics[] =>
      days.map((day) => ({
        date: day.date,
        steps: day.steps,
        moveCalories: day.moveCalories,
        restMinutes: day.restMinutes,
        breatheMinutes: day.breatheMinutes,
        source: "apple_health",
        readinessScore: null,
        activities: [],
        stepActivities: [],
        restPeriods: [],
        breathworkSessions: [],
      }));
    const { days } = collectAppleHealthXml(xml);

    // The first export covers 2 to 4 Nov. 3 Nov is corrected by hand afterwards.
    expect(await insertNewDailyMetrics(userId, toMetrics(days.slice(0, 3)))).toEqual({ inserted: 3, skippedDates: [] });
    const corrected = await readDay(userId, "2026-11-03");
    expect(corrected.metric).toMatchObject({ steps: 2100, rest: null, breathe: null });
    expect(await changeDay(userId, entry({
      date: "2026-11-03", action: "metric", revision: corrected.metric.revision,
      steps: "2200", calories: "29", rest: "", breathe: "",
    }))).toBe("Saved.");

    // A newer export overlaps those days and adds 5 Nov.
    expect(await insertNewDailyMetrics(userId, toMetrics(days))).toEqual({
      inserted: 1,
      skippedDates: ["2026-11-02", "2026-11-03", "2026-11-04"],
    });

    const saved = await readDailyMetrics(userId);
    expect(saved.map((day) => [day.date, day.source, day.steps, day.restMinutes])).toEqual([
      ["2026-11-02", "apple_health", 5500, 440],
      ["2026-11-03", "apple_health", 2200, null],
      ["2026-11-04", "apple_health", 6800, null],
      ["2026-11-05", "apple_health", 3000, 420],
    ]);
    expect(saved[1].manuallyCorrected).toBe(true);
    // Blank totals are left out of averages rather than counted as zero.
    expect((await readMetricAverages(userId)).restMinutes).toBe(430);
  });

  it("rejects a day with no totals at all and sources it doesn't know", async () => {
    const id = () => randomUUID();
    await expect(pool.query(
      "INSERT INTO daily_metrics (id, user_id, metric_date, source) VALUES ($1, $2, '2026-11-09', 'apple_health')",
      [id(), userId],
    )).rejects.toThrow(/daily_metrics_has_a_total_check/);
    await expect(pool.query(
      "INSERT INTO daily_metrics (id, user_id, metric_date, steps, source) VALUES ($1, $2, '2026-11-09', 10, 'fitbit')",
      [id(), userId],
    )).rejects.toThrow(/daily_metrics_source_check/);
    for (const [day, source] of [["10", "garmin"], ["11", "strava"], ["12", "oura"]]) {
      await pool.query(
        `INSERT INTO daily_metrics (id, user_id, metric_date, steps, source) VALUES ($1, $2, '2026-11-${day}', 10, $3)`,
        [id(), userId, source],
      );
    }
  });

  it("fills blank totals on saved days from a second source without replacing anything", async () => {
    const { fillDailyMetrics, insertNewDailyMetrics, readDailyMetrics } = await import("./metricsRepository");
    const { changeDay, readDay } = await import("./journal");
    const blank = { readinessScore: null, activities: [], stepActivities: [], restPeriods: [], breathworkSessions: [] };
    // Apple Health first: steps and move, no sleep on any day.
    await insertNewDailyMetrics(userId, ["2026-11-18", "2026-11-19", "2026-11-20"].map((date) => ({
      ...blank, date, source: "apple_health" as const, steps: 8000, moveCalories: 400, restMinutes: null, breatheMinutes: null,
    })));
    // Someone corrects the 20th by hand, so it's off limits.
    const day20 = await readDay(userId, "2026-11-20");
    await changeDay(userId, entry({ date: "2026-11-20", action: "metric", revision: day20.metric.revision, steps: "8100", calories: "400", rest: "", breathe: "" }));

    const oura = (date: string) => ({
      ...blank,
      date,
      source: "oura" as const,
      steps: 9999,
      moveCalories: 999,
      restMinutes: 446,
      breatheMinutes: 17,
      breathworkSessions: [
        { id: "m1", name: "Meditation", durationMinutes: 12 },
        { id: "m2", name: "Breathing", durationMinutes: 5 },
      ],
    });
    expect(await fillDailyMetrics(userId, ["2026-11-18", "2026-11-20", "2026-11-21"].map(oura))).toEqual({
      inserted: 1,
      filledDates: ["2026-11-18"],
      skippedDates: ["2026-11-20"],
    });
    // Running it again changes nothing.
    expect(await fillDailyMetrics(userId, [oura("2026-11-18")])).toEqual({ inserted: 0, filledDates: [], skippedDates: ["2026-11-18"] });

    const byDate = Object.fromEntries((await readDailyMetrics(userId)).map((day) => [day.date, day]));
    expect(byDate["2026-11-18"]).toMatchObject({
      source: "apple_health",
      steps: 8000,
      moveCalories: 400,
      restMinutes: 446,
      breatheMinutes: 17,
    });
    expect(byDate["2026-11-18"].breathworkSessions).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Meditation", durationMinutes: 12 }),
      expect.objectContaining({ name: "Breathing", durationMinutes: 5 }),
    ]));
    expect(byDate["2026-11-19"]).toMatchObject({ restMinutes: null, breatheMinutes: null });
    expect(byDate["2026-11-20"]).toMatchObject({ steps: 8100, manuallyCorrected: true });
    expect(byDate["2026-11-20"].restMinutes ?? null).toBeNull();
    expect(byDate["2026-11-21"]).toMatchObject({ source: "oura", steps: 9999, restMinutes: 446 });
  });

  it("keeps Garmin and Oura HRV (RMSSD) apart from Apple Health HRV (SDNN)", async () => {
    const { saveVitals } = await import("./vitalsRepository");
    await saveVitals(userId, [{ date: "2026-11-18", hrv: 44, restingHeartRate: 58 }]);
    await saveVitals(userId, [{ date: "2026-11-18", hrv: 71, restingHeartRate: 49 }], "oura");
    await saveVitals(userId, [{ date: "2026-11-19", hrv: 61, restingHeartRate: null }], "garmin");
    const { rows } = await pool.query(
      `SELECT local_date::text AS date, metric_key, value::float AS value, input_fingerprint FROM daily_metric_aggregates
        WHERE user_id=$1 ORDER BY local_date, metric_key`,
      [userId],
    );
    expect(rows).toEqual([
      { date: "2026-11-18", metric_key: "hrv_rmssd", value: 71, input_fingerprint: "oura_export" },
      { date: "2026-11-18", metric_key: "hrv_sdnn", value: 44, input_fingerprint: "apple_health_export" },
      // The newest import's resting heart rate wins, and says where it came from.
      { date: "2026-11-18", metric_key: "resting_heart_rate", value: 49, input_fingerprint: "oura_export" },
      { date: "2026-11-19", metric_key: "hrv_rmssd", value: 61, input_fingerprint: "garmin_export" },
    ]);
  });

  it("keeps absent check-ins absent and resolves concurrent saves without overwriting", async () => {
    const { changeDay, readDay } = await import("./journal");
    const date = "2026-04-10";
    expect((await readDay(userId, date)).checkIn).toBeUndefined();
    const values = { date, action: "context", note: "Synthetic only" };
    const saves = await Promise.all([
      changeDay(userId, entry(values)),
      changeDay(userId, entry(values)),
    ]);
    expect(saves.filter((value) => value === "Saved.")).toHaveLength(1);
    expect(
      (
        await pool.query(
          "SELECT 1 FROM daily_check_ins WHERE user_id=$1 AND local_date=$2",
          [userId, date],
        )
      ).rowCount,
    ).toBe(1);
    expect(await changeDay(userId, entry({ date, action: "context" }))).toMatch(
      /Choose/,
    );
    expect((await readDay(legacyUser, date)).checkIn).toBeUndefined();
  });

  it("removes a detailed day and all its contributions without changing another account", async () => {
    const { insertDailyMetrics } = await import("./metricsRepository");
    const { changeDay, readDay } = await import("./journal");
    const date = "2026-04-11";
    await insertDailyMetrics(userId, [makeMetric(date)]);
    const id = (
      await pool.query(
        "SELECT id FROM daily_metrics WHERE user_id=$1 AND metric_date=$2",
        [userId, date],
      )
    ).rows[0].id;
    const metric = (await readDay(userId, date)).metric;
    expect(
      await changeDay(
        legacyUser,
        entry({
          date,
          action: "delete-metric",
          revision: metric.revision,
          confirm: "yes",
        }),
      ),
    ).toMatch(/Reload/);
    expect(
      await changeDay(
        userId,
        entry({
          date,
          action: "delete-metric",
          revision: metric.revision,
          confirm: "yes",
        }),
      ),
    ).toBe("Saved.");
    expect(
      (
        await pool.query(
          "SELECT 1 FROM metric_contributions WHERE daily_metric_id=$1",
          [id],
        )
      ).rowCount,
    ).toBe(0);
  });

  it("preserves the original source and readiness score on a manual correction to an import", async () => {
    const { changeDay, readDay } = await import("./journal");
    const { insertDailyMetrics, readDailyMetrics } =
      await import("./metricsRepository");
    const date = "2026-06-05";
    await insertDailyMetrics(userId, [
      makeMetric(date, {
        activities: [],
        stepActivities: [],
        restPeriods: [],
        breathworkSessions: [],
      }),
    ]);
    const before = await readDay(userId, date);
    expect(
      await changeDay(
        userId,
        entry({
          date,
          action: "metric",
          revision: before.metric.revision,
          steps: "34",
          calories: "10",
          rest: "20",
          breathe: "5",
        }),
      ),
    ).toBe("Saved.");
    expect(await readDailyMetrics(userId)).toMatchObject([
      {
        date,
        source: "import",
        readinessScore: 80,
        manuallyCorrected: true,
        steps: 34,
      },
    ]);
  });

  it("exports a signed-in fixture and requires its password and confirmation for cascading deletion", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic-test-client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-test-secret");
    const { hashPassword } = await import("better-auth/crypto");
    const { auth } = await import("./auth");
    const { GET } = await import("@/app/api/export/route");
    const { changeDay } = await import("./journal");
    const password = randomUUID();
    await pool.query("UPDATE users SET email_verified=true WHERE id=$1", [
      userId,
    ]);
    await pool.query(
      "INSERT INTO user_accounts(id,account_id,provider_id,user_id,password) VALUES($1,$2,'credential',$2::text::uuid,$3)",
      [randomUUID(), userId, await hashPassword(password)],
    );
    const origin = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    async function call(
      path: string,
      body: object,
      headers: Record<string, string> = {},
    ) {
      return auth.handler(
        new Request(origin + "/api/auth/" + path, {
          method: "POST",
          headers: { "content-type": "application/json", origin, ...headers },
          body: JSON.stringify(body),
        }),
      );
    }
    const login = await call("sign-in/email", {
      email: userId + "@example.com",
      password,
    });
    expect(login.status).toBe(200);
    const cookie = login.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const request = new Request(origin + "/api/export", {
      headers: { cookie },
    });
    const date = "2026-11-03";
    await changeDay(
      userId,
      entry({ date, action: "context", note: "Owned fixture" }),
    );
    await changeDay(
      legacyUser,
      entry({ date, action: "context", note: "Other fixture" }),
    );
    expect((await GET(new Request(origin + "/api/export"))).status).toBe(401);
    const { insertDailyMetrics } = await import("./metricsRepository");
    await insertDailyMetrics(userId, [makeMetric(date)]);
    const { saveVitals } = await import("./vitalsRepository");
    await saveVitals(userId, [{ date, hrv: 42, restingHeartRate: null }]);
    const { saveCoachNotes } = await import("./coachNotesRepository");
    await saveCoachNotes(userId, { on: true, affects: "Dizzy", limits: "", helps: "", include: [] });
    const response = await GET(request);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({
      metrics: [
        {
          date,
          steps: 1000,
          source: "import",
          move_kcal: 200,
          contributions: expect.arrayContaining([
            expect.objectContaining({ type: "steps", quantity: 1000 }),
          ]),
        },
      ],
      check_ins: [
        {
          date,
          note: "Owned fixture",
          answers: [expect.objectContaining({ field: "Notes", note: "Owned fixture" })],
        },
      ],
      check_in_fields: expect.arrayContaining([
        expect.objectContaining({ label: "Energy", kind: "score", hidden: false, score_labels: expect.any(Array) }),
      ]),
      daily_readings: [expect.objectContaining({ date, metric: "hrv_sdnn", value: 42, unit: "ms" })],
      notes_for_coach_or_doctor: { turned_on: true, how_it_affects_me: "Dizzy", added_from_records: [] },
    });
    expect(
      (await call("unlink-account", { accountId: "other" }, { cookie })).status,
    ).toBe(403);
    expect(
      (
        await call(
          "link-social",
          { provider: "google", scopes: ["email"] },
          { cookie },
        )
      ).status,
    ).toBe(400);
    // Exercise Better Auth state, session and account persistence locally. Only the
    // two network calls to Google are replaced with deterministic fixture data.
    const ctx = await auth.$context;
    const google = ctx.socialProviders.find((p) => p.id === "google")!;
    const subject = randomUUID();
    let email = userId + "@example.com";
    let verified = true;
    const exchange = vi
      .spyOn(google, "validateAuthorizationCode")
      .mockResolvedValue({ accessToken: "synthetic-token" });
    const profile = vi
      .spyOn(google, "getUserInfo")
      .mockImplementation(async () => ({
        data: { sub: subject },
        user: { name: "Synthetic Google", email, emailVerified: verified },
      }));
    async function flow(path: string, cancel = false) {
      const begin = await call(
        path,
        {
          provider: "google",
          callbackURL: "/home",
          errorCallbackURL: "/?failed=1",
          disableRedirect: true,
        },
        { cookie },
      );
      expect(begin.status).toBe(200);
      const url = new URL((await begin.json()).url);
      expect(url.searchParams.get("scope")?.split(" ").sort()).toEqual([
        "email",
        "openid",
        "profile",
      ]);
      const stateCookie = begin.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      const callback = new URL(origin + "/api/auth/callback/google");
      callback.searchParams.set("state", url.searchParams.get("state")!);
      callback.searchParams.set(
        cancel ? "error" : "code",
        cancel ? "access_denied" : "synthetic-code",
      );
      const finish = () =>
        auth.handler(
          new Request(callback, {
            headers: { cookie: cookie + "; " + stateCookie },
          }),
        );
      return { result: await finish(), repeat: finish };
    }
    async function linkedAccounts() {
      return (
        await pool.query(
          "SELECT id,user_id FROM user_accounts WHERE provider_id='google' AND account_id=$1",
          [subject],
        )
      ).rows;
    }
    try {
      await flow("sign-in/social");
      expect(await linkedAccounts()).toEqual([]);
      await flow("link-social", true);
      expect(await linkedAccounts()).toEqual([]);
      email = legacyUser + "@example.test";
      await flow("link-social");
      expect(await linkedAccounts()).toEqual([]);
      email = userId + "@example.com";
      verified = false;
      await flow("link-social");
      expect(await linkedAccounts()).toEqual([]);
      verified = true;
      await pool.query(
        "INSERT INTO user_accounts(id,user_id,provider_id,account_id) VALUES($1,$2,'google',$3)",
        [randomUUID(), legacyUser, subject],
      );
      await flow("link-social");
      expect(await linkedAccounts()).toMatchObject([{ user_id: legacyUser }]);
      await pool.query(
        "DELETE FROM user_accounts WHERE user_id=$1 AND provider_id='google'",
        [legacyUser],
      );
      const linked = await flow("link-social");
      expect(await linkedAccounts()).toMatchObject([{ user_id: userId }]);
      await linked.repeat();
      const accounts = await linkedAccounts();
      expect(accounts).toHaveLength(1);
      const signedIn = await flow("sign-in/social");
      const googleCookie = signedIn.result.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
      expect(
        (
          await auth.api.getSession({
            headers: new Headers({ cookie: googleCookie }),
          })
        )?.user.id,
      ).toBe(userId);
      // The phone app: opened through the server, sent back to the app with the session.
      const fromApp = await call(
        "sign-in/social",
        {
          provider: "google",
          callbackURL: "baselineplus:///",
          errorCallbackURL: "baselineplus:///",
        },
        { origin: "", "expo-origin": "baselineplus://" },
      );
      expect(fromApp.status).toBe(200);
      const authorizationURL = (await fromApp.json()).url as string;
      const opened = await auth.handler(
        new Request(
          origin +
            "/api/auth/expo-authorization-proxy?" +
            new URLSearchParams({ authorizationURL }),
        ),
      );
      expect(opened.headers.get("location")).toBe(authorizationURL);
      const returned = await auth.handler(
        new Request(
          origin +
            "/api/auth/callback/google?" +
            new URLSearchParams({
              code: "synthetic-code",
              state: new URL(authorizationURL).searchParams.get("state")!,
            }),
          {
            headers: {
              cookie: opened.headers
                .getSetCookie()
                .map((c) => c.split(";")[0])
                .join("; "),
            },
          },
        ),
      );
      const appUrl = new URL(returned.headers.get("location")!);
      expect(appUrl.protocol).toBe("baselineplus:");
      const { parseSetCookieHeader } = await import("better-auth/cookies");
      const appCookie = [
        ...parseSetCookieHeader(appUrl.searchParams.get("cookie")!),
      ]
        .map(([name, { value }]) => name + "=" + value)
        .join("; ");
      expect(
        (await auth.api.getSession({ headers: new Headers({ cookie: appCookie }) }))
          ?.user.id,
      ).toBe(userId);
      expect(
        (
          await call(
            "unlink-account",
            { accountId: accounts[0].id },
            { cookie },
          )
        ).status,
      ).toBe(200);
      expect(await linkedAccounts()).toEqual([]);
    } finally {
      profile.mockRestore();
      exchange.mockRestore();
      vi.unstubAllEnvs();
    }
    await pool.query(
      "UPDATE user_sessions SET created_at=now()-interval '6 minutes' WHERE user_id=$1",
      [userId],
    );
    expect(
      (await call("link-social", { provider: "google" }, { cookie })).status,
    ).toBe(403);
    const confirmed = { cookie, "x-baseline-confirm-deletion": userId };
    expect((await call("delete-user", { password }, { cookie })).status).toBe(
      403,
    );
    expect((await call("delete-user", {}, confirmed)).status).toBe(403);
    expect(
      (await call("delete-user", { password: "incorrect" }, confirmed)).ok,
    ).toBe(false);
    await pool.query(
      "INSERT INTO auth_verifications(id,identifier,value,expires_at) VALUES($1,$2,$3,now()+interval '1 minute')",
      [randomUUID(), "reset-password:" + randomUUID(), userId],
    );
    expect((await call("delete-user", { password }, confirmed)).status).toBe(
      200,
    );
    expect((await GET(request)).status).toBe(401);
    for (const table of [
      "user_sessions",
      "user_accounts",
      "daily_check_ins",
      "check_in_answers",
      "check_in_fields",
      "daily_metrics",
    ]) {
      expect(
        (
          await pool.query("SELECT 1 FROM " + table + " WHERE user_id=$1", [
            userId,
          ])
        ).rowCount,
      ).toBe(0);
    }
    expect(
      (
        await pool.query("SELECT 1 FROM auth_verifications WHERE value=$1", [
          userId,
        ])
      ).rowCount,
    ).toBe(0);
    expect(
      (
        await pool.query("SELECT 1 FROM daily_check_ins WHERE user_id=$1", [
          legacyUser,
        ])
      ).rowCount,
    ).toBe(1);
  });

  it("rejects missing and expired verification links and safely repeats a valid link", async () => {
    const { auth } = await import("./auth");
    const { createEmailVerificationToken } = await import("better-auth/api");
    const origin = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    const email = userId + "@example.com";
    const secret = (await auth.$context).secret;
    const expired = await createEmailVerificationToken(
      secret,
      email,
      undefined,
      -60,
    );
    const verify = (token?: string) =>
      auth.handler(
        new Request(
          origin +
            "/api/auth/verify-email" +
            (token ? "?token=" + encodeURIComponent(token) : ""),
        ),
      );
    expect((await verify()).ok).toBe(false);
    expect((await verify(expired)).ok).toBe(false);
    expect(
      (
        await pool.query("SELECT email_verified FROM users WHERE id=$1", [
          userId,
        ])
      ).rows[0].email_verified,
    ).toBe(false);
    const valid = await createEmailVerificationToken(secret, email);
    expect((await verify(valid)).ok).toBe(true);
    expect((await verify(valid)).ok).toBe(true);
    expect(
      (await pool.query("SELECT id FROM users WHERE email=$1", [email])).rows,
    ).toEqual([{ id: userId }]);
  });

  it("preserves a pre-migration record with a genuine zero score", async () => {
    const { readDailyMetrics } = await import("@/lib/metricsRepository");
    expect(await readDailyMetrics(legacyUser)).toMatchObject([
      { date: "2026-09-01", steps: 23, readinessScore: 0 },
    ]);
  });

  it.each(["", "owner@example.test"])(
    "restricts new registrations at the database boundary (owner: %s)",
    async (owner) => {
      vi.stubEnv("BASELINE_OWNER_EMAIL", owner);
      try {
        const { auth } = await import("@/lib/auth");
        const email = randomUUID() + "@example.test";
        await auth.api.signUpEmail({
          body: { email, name: "Not on list", password: randomUUID() },
        });
        expect(
          (await pool.query("SELECT id FROM users WHERE email = $1", [email]))
            .rowCount,
        ).toBe(0);
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it("lets an invited address register and stops it once the invite is removed", async () => {
    vi.stubEnv("BASELINE_OWNER_EMAIL", "owner@example.test");
    try {
      const { auth } = await import("@/lib/auth");
      const { addInvite, removeInvite } = await import("@/lib/betaInvites");
      const invited = randomUUID() + "@example.test";
      const removed = randomUUID() + "@example.test";
      await addInvite(invited.toUpperCase(), "Fixture", userId);
      await addInvite(removed, null, userId);
      await removeInvite(removed);
      for (const email of [invited, removed])
        await auth.api.signUpEmail({ body: { email, name: "Invitee", password: randomUUID() } }).catch(() => undefined);
      const { rows } = await pool.query("SELECT email FROM users WHERE email = ANY($1)", [[invited, removed]]);
      expect(rows).toEqual([{ email: invited }]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("counts confirmed testers, leaving out the owner and the demo account", async () => {
    vi.stubEnv("BASELINE_OWNER_EMAIL", "Owner-Spots@example.test");
    const added = ["owner-spots@example.test", "demo@baseline.example", "tester-spots@example.test", "unconfirmed-spots@example.test"];
    try {
      const { countTesters, isBetaFull, TESTER_LIMIT } = await import("@/lib/betaSpots");
      const before = await countTesters();
      for (const email of added)
        await pool.query(
          "INSERT INTO users (id, email, display_name, email_verified) VALUES ($1, $2, 'Spots fixture', $3) ON CONFLICT DO NOTHING",
          [randomUUID(), email, !email.startsWith("unconfirmed")],
        );
      expect(await countTesters()).toBe(before + 1);
      expect(await isBetaFull()).toBe(false);
      for (let i = before + 1; i < TESTER_LIMIT; i++)
        await pool.query(
          "INSERT INTO users (id, email, display_name, email_verified) VALUES ($1, $2, 'Spots fixture', true)",
          [randomUUID(), `spot-${i}@example.test`],
        );
      expect(await isBetaFull()).toBe(true);
    } finally {
      await pool.query("DELETE FROM users WHERE display_name = 'Spots fixture'");
      vi.unstubAllEnvs();
    }
  });

  it("keeps one access request per address, caps the day and throttles each client", async () => {
    const { addRequest, approveRequest, countIphonePeople, listRequests, removeRequest, withinRequestLimit, REQUEST_LIMITS } = await import("@/lib/betaRequests");
    const { addInvite, removeInvite } = await import("@/lib/betaInvites");
    const asked = `${randomUUID()}@example.test`;
    expect(await addRequest(asked.toUpperCase(), "  Trail runs ", true)).toBe("new");
    expect(await addRequest(asked, "Again", false)).toBe("existing");
    await addInvite(asked, null, userId);
    expect((await listRequests()).find((r) => r.email === asked)).toMatchObject({ message: "Trail runs", hasIphone: true, invited: true, joined: false });
    for (let i = 1; i < REQUEST_LIMITS.perDay; i++) expect(await addRequest(`cap-${i}@example.test`, "", false)).toBe("new");
    expect(await addRequest("one-too-many@example.test", "", false)).toBe("full");
    expect(await addRequest(asked, "", false)).toBe("existing");
    await removeRequest("cap-1@example.test");
    expect((await listRequests()).some((r) => r.email === "cap-1@example.test")).toBe(false);
    // Approving moves the request to the invites and still counts the person once.
    expect(await countIphonePeople()).toBe(1);
    expect(await approveRequest(asked, userId)).toBe(true);
    expect(await approveRequest(asked, userId)).toBe(false);
    expect(await countIphonePeople()).toBe(1);
    expect((await listRequests()).some((r) => r.email === asked)).toBe(false);
    await removeInvite(asked);
    await pool.query("DELETE FROM beta_requests");

    const client = randomUUID();
    const now = Date.now();
    for (let i = 0; i < REQUEST_LIMITS.perClient; i++) expect(await withinRequestLimit(client, now + i)).toBe(true);
    expect(await withinRequestLimit(client, now + 10)).toBe(false);
    expect(await withinRequestLimit(randomUUID(), now + 10)).toBe(true);
    expect(await withinRequestLimit(client, now + REQUEST_LIMITS.windowMs)).toBe(true);
  });

  it("inserts and reads back daily metrics with their contributions", async () => {
    const { insertDailyMetrics, readDailyMetrics, readMetricAverages } =
      await import("@/lib/metricsRepository");

    const inserted = await insertDailyMetrics(userId, [
      makeMetric("2026-01-01"),
      makeMetric("2026-01-02", { steps: 2000 }),
    ]);
    expect(inserted).toBe(2);

    const metrics = await readDailyMetrics(userId);
    expect(metrics).toHaveLength(2);
    expect(metrics[0].date).toBe("2026-01-01");
    expect(metrics[1].date).toBe("2026-01-02");
    expect(metrics[0].activities).toHaveLength(1);
    expect(metrics[0].stepActivities[0].steps).toBe(1000);

    const averages = await readMetricAverages(userId);
    expect(averages.steps).toBe(1500);
  });

  it("keeps missing scores and observed zeros separate across accounts sharing a date", async () => {
    const { readDailyMetrics, insertDailyMetrics } =
      await import("@/lib/metricsRepository");
    const other = randomUUID();
    await pool.query(
      "INSERT INTO users (id, email, display_name) VALUES ($1, $2, 'Second fixture')",
      [other, other + "@example.test"],
    );
    const summary = makeMetric("2026-11-01", {
      activities: [],
      stepActivities: [],
      restPeriods: [],
      breathworkSessions: [],
      readinessScore: null,
    });
    await insertDailyMetrics(userId, [summary]);
    await insertDailyMetrics(other, [
      { ...summary, steps: 0, readinessScore: 0 },
    ]);
    expect(await readDailyMetrics(userId)).toMatchObject([
      { steps: 1000, readinessScore: null, activities: [] },
    ]);
    expect(await readDailyMetrics(other)).toMatchObject([
      { steps: 0, readinessScore: 0 },
    ]);
  });

  it("throws DuplicateMetricDateError and rolls back when a date already exists", async () => {
    const { insertDailyMetrics, readDailyMetrics, DuplicateMetricDateError } =
      await import("@/lib/metricsRepository");

    await insertDailyMetrics(userId, [makeMetric("2026-01-01")]);
    await expect(
      insertDailyMetrics(userId, [
        makeMetric("2026-01-01"),
        makeMetric("2026-01-02"),
      ]),
    ).rejects.toThrow(DuplicateMetricDateError);

    // The batch should have been rolled back entirely: 2026-01-02 must not exist either.
    const metrics = await readDailyMetrics(userId);
    expect(metrics).toHaveLength(1);
    expect(metrics[0].date).toBe("2026-01-01");
  });

  it("isolates overlapping dates across sessions and rejects expired or signed-out sessions", async () => {
    const { auth } = await import("./auth");
    const { hashPassword } = await import("better-auth/crypto");
    const { GET, POST } = await import("@/app/api/metrics/route");
    const { changeDay } = await import("./journal");
    const other = randomUUID();
    await pool.query(
      "INSERT INTO users(id,email,display_name,email_verified) VALUES($1,$2,'Second session fixture',true)",
      [other, other + "@example.test"],
    );
    await pool.query("UPDATE users SET email_verified=true WHERE id=$1", [
      userId,
    ]);
    const origin = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    const ids = [userId, other];
    const postAuth = (route: string, body: object, cookie = "") =>
      auth.handler(
        new Request(origin + "/api/auth/" + route, {
          method: "POST",
          headers: { origin, "content-type": "application/json", cookie },
          body: JSON.stringify(body),
        }),
      );
    expect((await GET(new Request(origin + "/api/metrics"))).status).toBe(401);
    for (const [index, id] of ids.entries()) {
      const password = randomUUID();
      const email = (
        await pool.query("SELECT email FROM users WHERE id=$1", [id])
      ).rows[0].email;
      await pool.query(
        "INSERT INTO user_accounts(id,account_id,provider_id,user_id,password) VALUES($1,$2,'credential',$3,$4)",
        [randomUUID(), id, id, await hashPassword(password)],
      );
      await changeDay(
        id,
        entry({
          date: "2026-11-12",
          action: "metric",
          steps: String(index + 1),
          calories: "0",
          rest: "0",
          breathe: "0",
        }),
      );
      async function login() {
        let response = await postAuth("sign-in/email", { email, password });
        for (
          let attempt = 0;
          response.status === 429 && attempt < 3;
          attempt++
        ) {
          const seconds = Math.min(
            60,
            Number(response.headers.get("retry-after")) || 10,
          );
          await new Promise((resolve) =>
            setTimeout(resolve, (seconds + 1) * 1000),
          );
          response = await postAuth("sign-in/email", { email, password });
        }
        expect(response.status).toBe(200);
        return response.headers
          .getSetCookie()
          .map((value) => value.split(";")[0])
          .join("; ");
      }
      let cookie = await login();
      const request = () =>
        new Request(origin + "/api/metrics?userId=" + ids[1 - index], {
          headers: { cookie },
        });
      expect(await (await GET(request())).json()).toMatchObject({
        metrics: [{ date: "2026-11-12", steps: index + 1 }],
      });
      const wrongPreview = new Request(origin + "/api/metrics", {
        method: "POST",
        headers: {
          cookie,
          "X-Baseline-Preview-Owner": ids[1 - index],
          "content-type": "application/json",
        },
        body: JSON.stringify([makeMetric("2026-11-13")]),
      });
      expect((await POST(wrongPreview)).status).toBe(409);
      expect(
        (await pool.query("SELECT 1 FROM daily_metrics WHERE user_id=$1", [id]))
          .rowCount,
      ).toBe(1);
      await pool.query(
        "UPDATE user_sessions SET expires_at=now()-interval '1 minute' WHERE user_id=$1",
        [id],
      );
      expect((await GET(request())).status).toBe(401);
      cookie = await login();
      expect((await postAuth("sign-out", {}, cookie)).status).toBe(200);
      expect((await GET(request())).status).toBe(401);
    }
  }, 120_000);

  it("returns zeroed averages for a user with no records", async () => {
    const { readMetricAverages } = await import("@/lib/metricsRepository");
    const averages = await readMetricAverages(userId);
    expect(averages).toEqual({
      steps: 0,
      moveCalories: 0,
      restMinutes: 0,
      breatheMinutes: 0,
    });
  });
  describe("configurable check-ins (008)", () => {
    const day = "2026-11-20";

    it("gives every account Energy, Soreness and Notes with 1-5 descriptions", async () => {
      const { listCheckInFields } = await import("./checkIns");
      const fields = await listCheckInFields(userId);
      expect(fields.map((f) => [f.label, f.kind, f.systemKey])).toEqual([
        ["Energy", "score", "energy"],
        ["Soreness", "score", "soreness"],
        ["Notes", "notes", "notes"],
      ]);
      expect(fields[0].scoreLabels).toHaveLength(5);
      expect(fields[0].promptMetrics).toEqual(["hrv", "resting_heart_rate", "sleep_duration"]);
    });

    it("backfilled existing seed check-ins into answers", async () => {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS missing FROM daily_check_ins c
         WHERE c.energy IS NOT NULL AND NOT EXISTS (
           SELECT 1 FROM check_in_answers a JOIN check_in_fields f ON f.id = a.field_id
           WHERE a.user_id = c.user_id AND a.local_date = c.local_date AND f.system_key = 'energy' AND a.score = c.energy)`,
      );
      expect(rows[0].missing).toBe(0);
    });

    it("saves, edits, partly clears and isolates answers, keeping legacy columns in step", async () => {
      const { addCheckInField, listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      const dizziness = await addCheckInField(userId, { label: "Dizziness", kind: "score" });
      const fluids = await addCheckInField(userId, { label: "Fluids", kind: "number", unit: "L" });
      const flare = await addCheckInField(userId, { label: "Flare today", kind: "yes_no" });
      if (!dizziness.ok || !fluids.ok || !flare.ok) throw new Error("field setup failed");
      const fields = await listCheckInFields(userId);
      const energy = fields.find((f) => f.systemKey === "energy")!;
      const notes = fields.find((f) => f.systemKey === "notes")!;

      expect(await saveCheckIn(userId, day, {})).toMatchObject({ ok: false });
      expect(await saveCheckIn(userId, day, { [energy.id]: "7" })).toMatchObject({ ok: false, message: /1 to 5/ });
      const first = await saveCheckIn(userId, day, {
        [energy.id]: "2",
        [dizziness.field.id]: "4",
        [fluids.field.id]: "2.5",
        [flare.field.id]: "no",
        [notes.id]: { tags: ["heat", "heat", " travel "], note: "Long day" },
      });
      if (!first.ok) throw new Error(first.message);
      const saved = await readCheckIn(userId, day);
      expect(saved?.answers[dizziness.field.id]).toEqual({ kind: "score", score: 4 });
      expect(saved?.answers[fluids.field.id]).toEqual({ kind: "number", number: 2.5 });
      expect(saved?.answers[flare.field.id]).toEqual({ kind: "yes_no", yesNo: false });
      expect(saved?.answers[notes.id]).toEqual({ kind: "notes", tags: ["heat", "travel"], note: "Long day" });
      const legacy = await pool.query(
        "SELECT energy, soreness, note FROM daily_check_ins WHERE user_id=$1 AND local_date=$2",
        [userId, day],
      );
      expect(legacy.rows[0]).toEqual({ energy: 2, soreness: null, note: "Long day" });

      // A second tab with a new check-in, or a stale revision, is refused.
      expect(await saveCheckIn(userId, day, { [energy.id]: "3" })).toMatchObject({ ok: false, message: /Reload/ });
      expect(await saveCheckIn(userId, day, { [energy.id]: "3" }, "2000-01-01")).toMatchObject({ ok: false });
      // Another account cannot write to these fields.
      expect(await saveCheckIn(legacyUser, day, { [energy.id]: "3" })).toMatchObject({ ok: false });
      expect(await readCheckIn(legacyUser, day)).toBeNull();

      // Clearing one field leaves the rest; omitted fields are untouched.
      const second = await saveCheckIn(userId, day, { [energy.id]: "", [fluids.field.id]: "3" }, first.revision);
      if (!second.ok) throw new Error(second.message);
      const edited = await readCheckIn(userId, day);
      expect(edited?.answers[energy.id]).toBeUndefined();
      expect(edited?.answers[fluids.field.id]).toEqual({ kind: "number", number: 3 });
      expect(edited?.answers[dizziness.field.id]).toEqual({ kind: "score", score: 4 });
    });

    it("mirrors the old journal form into answers", async () => {
      const { changeDay } = await import("./journal");
      const { readCheckIn, listCheckInFields } = await import("./checkIns");
      const form = new FormData();
      for (const [k, v] of Object.entries({ date: day, action: "context", energy: "4", soreness: "1", note: "Easy spin" }))
        form.set(k, v);
      expect(await changeDay(userId, form)).toBe("Saved.");
      const [energy, soreness, notes] = await listCheckInFields(userId);
      const saved = await readCheckIn(userId, day);
      expect(saved?.answers[energy.id]).toEqual({ kind: "score", score: 4 });
      expect(saved?.answers[soreness.id]).toEqual({ kind: "score", score: 1 });
      expect(saved?.answers[notes.id]).toEqual({ kind: "notes", tags: [], note: "Easy spin" });
    });

    // T057: what the journal form actually sends. It posts every active field, empty when skipped.
    function formAnswers(fields: Array<{ id: string; kind: string }>, answers: Record<string, unknown>) {
      return Object.fromEntries(
        fields.map((f) => [f.id, answers[f.id] ?? (f.kind === "notes" ? { tags: [], note: "" } : "")]),
      );
    }

    it("saves a check-in where most questions were skipped, as not recorded", async () => {
      const { applyCheckInPreset, listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      expect(await applyCheckInPreset(userId, "pots")).toMatchObject({ ok: true });
      const fields = await listCheckInFields(userId);
      const byLabel = (label: string) => fields.find((f) => f.label === label)!;

      // Only Dizziness answered: the scores, yes/no questions, faces, fluids and notes were skipped.
      const saved = await saveCheckIn(userId, day, formAnswers(fields, { [byLabel("Dizziness").id]: "3" }));
      if (!saved.ok) throw new Error(saved.message);
      const read = await readCheckIn(userId, day);
      expect(read?.answers).toEqual({ [byLabel("Dizziness").id]: { kind: "score", score: 3 } });
      // Skipped is not a low score, a "no" or zero, in the answers or the legacy columns.
      const { rows } = await pool.query(
        `SELECT (SELECT count(*) FROM check_in_answers WHERE user_id=$1 AND local_date=$2)::int AS answers,
                c.energy, c.soreness, c.note
         FROM daily_check_ins c WHERE c.user_id=$1 AND c.local_date=$2`,
        [userId, day],
      );
      expect(rows[0]).toEqual({ answers: 1, energy: null, soreness: null, note: "" });

      // A note with only spaces and an empty tag list counts as skipped too.
      const notes = fields.find((f) => f.systemKey === "notes")!;
      const blank = await saveCheckIn(
        userId,
        day,
        formAnswers(fields, { [byLabel("Dizziness").id]: "3", [notes.id]: { tags: ["  "], note: "   " } }),
        saved.revision,
      );
      if (!blank.ok) throw new Error(blank.message);
      expect((await readCheckIn(userId, day))?.answers[notes.id]).toBeUndefined();
    });

    it("refuses a form with every question skipped and leaves no empty day behind", async () => {
      const { listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      const fields = await listCheckInFields(userId);
      expect(await saveCheckIn(userId, day, formAnswers(fields, {}))).toMatchObject({
        ok: false,
        message: /at least one field/,
      });
      expect(await readCheckIn(userId, day)).toBeNull();

      // Skipping everything on an existing check-in is refused too, and the saved answers stay.
      const energy = fields.find((f) => f.systemKey === "energy")!;
      const first = await saveCheckIn(userId, day, formAnswers(fields, { [energy.id]: "4" }));
      if (!first.ok) throw new Error(first.message);
      expect(await saveCheckIn(userId, day, formAnswers(fields, {}), first.revision)).toMatchObject({ ok: false });
      const kept = await readCheckIn(userId, day);
      expect(kept?.answers[energy.id]).toEqual({ kind: "score", score: 4 });
      expect(kept?.revision).toBe(first.revision);
    });

    it("keeps one result when the same check-in or edit is submitted twice", async () => {
      const { listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      const fields = await listCheckInFields(userId);
      const [energy, soreness] = fields;

      // A double-tap on Save for a new day: one save wins, the other is told to reload.
      const answers = formAnswers(fields, { [energy.id]: "2" });
      const firsts = await Promise.all([saveCheckIn(userId, day, answers), saveCheckIn(userId, day, answers)]);
      expect(firsts.filter((r) => r.ok)).toHaveLength(1);
      expect(firsts.find((r) => !r.ok)).toMatchObject({ message: /already exists/ });
      const created = firsts.find((r) => r.ok)!;
      if (!created.ok) throw new Error("unreachable");

      // Two edits sent with the same revision: the second can't overwrite the first.
      const edits = await Promise.all([
        saveCheckIn(userId, day, formAnswers(fields, { [energy.id]: "3" }), created.revision),
        saveCheckIn(userId, day, formAnswers(fields, { [energy.id]: "2", [soreness.id]: "5" }), created.revision),
      ]);
      expect(edits.filter((r) => r.ok)).toHaveLength(1);
      expect(edits.find((r) => !r.ok)).toMatchObject({ message: /another tab/ });
      const winner = edits.findIndex((r) => r.ok);
      expect((await readCheckIn(userId, day))?.answers).toEqual(
        winner === 0
          ? { [energy.id]: { kind: "score", score: 3 } }
          : { [energy.id]: { kind: "score", score: 2 }, [soreness.id]: { kind: "score", score: 5 } },
      );
      const { rows } = await pool.query(
        "SELECT count(*)::int AS n FROM daily_check_ins WHERE user_id=$1 AND local_date=$2",
        [userId, day],
      );
      expect(rows[0].n).toBe(1);
    });

    it("works for someone who never fills in a check-in", async () => {
      const { insertDailyMetrics, readDailyMetrics } = await import("./metricsRepository");
      const { readCheckIn, listCheckInFields } = await import("./checkIns");
      const { readDay, recentCheckIns } = await import("./journal");
      const { personalRecap } = await import("./personalRecap");
      const dates = Array.from({ length: 14 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
      await insertDailyMetrics(userId, dates.map((date) => makeMetric(date)));

      const rows = await readDailyMetrics(userId);
      expect(rows).toHaveLength(14);
      expect(rows.every((row) => row.checkIn === undefined)).toBe(true);
      expect(await readCheckIn(userId, dates[0])).toBeNull();
      expect((await readDay(userId, dates[0])).checkIn).toBeUndefined();
      expect(await recentCheckIns(userId)).toEqual([]);
      // The default fields exist but hold no answers.
      expect(await listCheckInFields(userId)).toHaveLength(3);
      const { rows: answers } = await pool.query("SELECT count(*)::int AS n FROM check_in_answers WHERE user_id=$1", [userId]);
      expect(answers[0].n).toBe(0);
      // The weekly recap still works, and counts no checked-in days.
      const recap = personalRecap(rows, rows[rows.length - 1], 7, "steps");
      expect(recap.week.median).toBe(1000);
      expect([recap.week.checkInCount, recap.previousWeek.checkInCount]).toEqual([0, 0]);
    });

    it("retires, restores, renames and deletes fields without touching other days", async () => {
      const {
        addCheckInField, clearCheckIn, countFieldAnswers, deleteCheckInField, listCheckInFields,
        readCheckIn, reorderCheckInFields, saveCheckIn, setCheckInFieldRetired, updateCheckInField,
      } = await import("./checkIns");
      const pain = await addCheckInField(userId, { label: "Pain", kind: "score" });
      if (!pain.ok) throw new Error(pain.message);
      expect(await addCheckInField(userId, { label: "pain", kind: "score" })).toMatchObject({ ok: false });
      expect(await addCheckInField(userId, { label: "Salt", kind: "yes_no", unit: "g" })).toMatchObject({ ok: false });
      const [energy] = await listCheckInFields(userId);
      const saved = await saveCheckIn(userId, day, { [pain.field.id]: "3" });
      if (!saved.ok) throw new Error(saved.message);
      await saveCheckIn(userId, "2026-11-21", { [pain.field.id]: "2", [energy.id]: "3" });

      expect(await setCheckInFieldRetired(userId, pain.field.id, true)).toMatchObject({ ok: true });
      expect((await listCheckInFields(userId)).some((f) => f.id === pain.field.id)).toBe(false);
      expect((await readCheckIn(userId, day))?.answers[pain.field.id]).toEqual({ kind: "score", score: 3 });
      expect(await setCheckInFieldRetired(userId, pain.field.id, false)).toMatchObject({ ok: true });
      expect(await updateCheckInField(userId, pain.field.id, { label: "Joint pain" })).toMatchObject({
        ok: true, field: { label: "Joint pain", kind: "score" },
      });
      const active = await listCheckInFields(userId);
      expect(await reorderCheckInFields(userId, active.map((f) => f.id).reverse())).toBe(true);
      expect((await listCheckInFields(userId))[0].label).toBe("Notes");
      expect(await reorderCheckInFields(userId, [active[0].id])).toBe(false);

      // With Notes kept last, a question added after reordering still lands above it.
      expect(await reorderCheckInFields(userId, active.map((f) => f.id))).toBe(true);
      const nausea = await addCheckInField(userId, { label: "Nausea", kind: "score" });
      if (!nausea.ok) throw new Error(nausea.message);
      expect((await listCheckInFields(userId)).slice(-2).map((f) => f.label)).toEqual(["Nausea", "Notes"]);
      expect(await deleteCheckInField(userId, nausea.field.id)).toBe(true);

      expect(await countFieldAnswers(userId, pain.field.id)).toBe(2);
      expect(await deleteCheckInField(userId, energy.id)).toBe(false);
      expect(await deleteCheckInField(legacyUser, pain.field.id)).toBe(false);
      expect(await deleteCheckInField(userId, pain.field.id)).toBe(true);
      // The day that only had Pain is gone; the other keeps Energy.
      expect(await readCheckIn(userId, day)).toBeNull();
      const other = await readCheckIn(userId, "2026-11-21");
      expect(other?.answers[energy.id]).toEqual({ kind: "score", score: 3 });
      expect(await clearCheckIn(userId, "2026-11-21", other!.revision)).toBe(true);
      const { rows } = await pool.query("SELECT count(*)::int AS n FROM check_in_answers WHERE user_id=$1", [userId]);
      expect(rows[0].n).toBe(0);
    });

    it("reads each day's symptoms with its metrics and workouts, by the same local date", async () => {
      const { addCheckInField, listCheckInFields, saveCheckIn, setCheckInFieldRetired } = await import("./checkIns");
      const { insertDailyMetrics, readDailyMetrics } = await import("./metricsRepository");
      const { readDay } = await import("./journal");
      const dizziness = await addCheckInField(userId, { label: "Dizziness", kind: "score" });
      const fluids = await addCheckInField(userId, { label: "Fluids", kind: "number", unit: "L" });
      const flare = await addCheckInField(userId, { label: "Flare today", kind: "yes_no" });
      if (!dizziness.ok || !fluids.ok || !flare.ok) throw new Error("field setup failed");
      const fields = await listCheckInFields(userId);
      const energy = fields.find((f) => f.systemKey === "energy")!;
      const notes = fields.find((f) => f.systemKey === "notes")!;

      await insertDailyMetrics(userId, [
        makeMetric(day, { activities: [{ id: "a1", name: "Easy ride", durationMinutes: 40, calories: 200 }] }),
        makeMetric("2026-11-21"),
      ]);
      const saved = await saveCheckIn(userId, day, {
        [energy.id]: "2",
        [dizziness.field.id]: "4",
        [fluids.field.id]: "2.25",
        [flare.field.id]: "yes",
        [notes.id]: { tags: ["heat"], note: "" },
      });
      if (!saved.ok) throw new Error(saved.message);
      // A hidden field's answers still belong to the day.
      await setCheckInFieldRetired(userId, flare.field.id, true);

      const [withCheckIn, without] = await readDailyMetrics(userId);
      expect(withCheckIn.checkIn).toEqual({
        energy: 2,
        soreness: null,
        symptoms: [
          { label: "Dizziness", kind: "score", value: 4, unit: null },
          { label: "Fluids", kind: "number", value: 2.25, unit: "L" },
          { label: "Flare today", kind: "yes_no", value: true, unit: null },
        ],
        tags: ["heat"],
      });
      expect(withCheckIn.activities).toEqual([expect.objectContaining({ name: "Easy ride", durationMinutes: 40 })]);
      // A day with metrics but no check-in, and a check-in with no metrics, both still read.
      expect(without.checkIn).toBeUndefined();
      await saveCheckIn(userId, "2026-11-22", { [energy.id]: "4" });
      expect(await readDailyMetrics(userId)).toHaveLength(2);
      expect((await readDay(userId, day)).activities).toEqual([{ name: "Easy ride", minutes: 40, calories: 200 }]);
      expect((await readDay(userId, "2026-11-22")).activities).toEqual([]);
      // Nothing leaks to another account on the same date.
      expect((await readDailyMetrics(legacyUser)).find((m) => m.date === day)?.checkIn?.symptoms ?? []).toEqual([]);
    });

    it("reads prompt history: newest HRV and resting HR aggregates, Apple Health sleep only", async () => {
      const { readPromptHistory } = await import("./promptHistory");
      const { insertDailyMetrics } = await import("./metricsRepository");
      const add = (date: string, key: string, value: number, version = 1, owner = userId) =>
        pool.query(
          `INSERT INTO daily_metric_aggregates (id, user_id, local_date, metric_key, value, unit, aggregation_method,
             selected_source_policy, input_fingerprint, aggregation_version)
           VALUES ($1, $2, $3, $4, $5, $6, 'mean', 'apple_health', 'fixture', $7)`,
          [randomUUID(), owner, date, key, value, key === "hrv_sdnn" ? "ms" : "bpm", version],
        );
      await add(day, "hrv_sdnn", 41.5);
      await add(day, "hrv_sdnn", 39, 2); // a newer calculation of the same day wins
      await add("2026-11-19", "resting_heart_rate", 58);
      await add("2026-10-01", "resting_heart_rate", 99); // outside the 28-day window
      await add(day, "resting_heart_rate", 70, 1, legacyUser); // someone else
      await insertDailyMetrics(userId, [
        makeMetric(day, { source: "apple_health", restMinutes: 410, restPeriods: [] }),
        makeMetric("2026-11-19", { restMinutes: 30 }), // CSV "rest" isn't sleep
      ]);
      expect(await readPromptHistory(userId, day)).toEqual({
        hrv: [{ date: day, value: 39 }],
        resting_heart_rate: [{ date: "2026-11-19", value: 58 }],
        sleep_duration: [{ date: day, value: 410 }],
      });
    });

    it("gives the seeded sample account six weeks of heart and sleep readings", async () => {
      const { readTodaySummary } = await import("./todaySummary");
      const { readVitals } = await import("./vitalsRepository");
      const seeded = (
        await pool.query("SELECT id, CURRENT_DATE::text AS today FROM users WHERE email = 'demo@baseline.example'")
      ).rows[0];
      const vitals = await readVitals(seeded.id);
      expect(vitals).toHaveLength(42);
      expect(vitals.every((v) => v.hrv !== null && v.restingHeartRate !== null)).toBe(true);
      const { vitals: today } = await readTodaySummary(seeded.id, seeded.today);
      // Every reading has enough days before it for a usual range.
      for (const reading of Object.values(today)) expect(reading?.low).toBeGreaterThan(0);

      // Reloading the seed starts the sample account over and leaves everyone else alone.
      const { saveVitals } = await import("./vitalsRepository");
      await saveVitals(userId, [{ date: seeded.today, hrv: 44, restingHeartRate: 61 }]);
      await saveVitals(seeded.id, [{ date: "2026-01-01", hrv: 99, restingHeartRate: 99 }]);
      await pool.query(readFileSync(path.join(__dirname, "..", "..", "database", "seed.sql"), "utf8"));
      expect(await readVitals(seeded.id)).toEqual(vitals);
      expect(await readVitals(userId)).toEqual([{ date: seeded.today, hrv: 44, restingHeartRate: 61 }]);
    });

    it("gives the dashboard check-ins from days without totals, and one kind of HRV", async () => {
      const { listCheckInFields, saveCheckIn } = await import("./checkIns");
      const { recentCheckIns } = await import("./journal");
      const { readVitals, saveVitals } = await import("./vitalsRepository");
      const { readDailyMetrics } = await import("./metricsRepository");
      const energy = (await listCheckInFields(userId)).find((f) => f.systemKey === "energy")!;
      const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
      await saveCheckIn(userId, day(1), { [energy.id]: 2 });
      await saveCheckIn(userId, day(2), { [energy.id]: 4 });
      expect(await readDailyMetrics(userId)).toEqual([]);
      expect((await recentCheckIns(userId, 365)).map((c) => [c.date, c.checkIn.energy])).toEqual([[day(1), 2], [day(2), 4]]);

      await saveVitals(userId, [day(1), day(2)].map((date) => ({ date, hrv: 50, restingHeartRate: 60 })));
      await saveVitals(userId, [{ date: day(3), hrv: 90, restingHeartRate: null }], "garmin");
      expect(await readVitals(userId)).toEqual([
        { date: day(2), hrv: 50, restingHeartRate: 60 },
        { date: day(1), hrv: 50, restingHeartRate: 60 },
      ]);
    });

    it("adds the POTS starter set once, skipping fields the owner already has", async () => {
      const { addCheckInField, applyCheckInPreset, listCheckInFields, setCheckInFieldRetired } = await import("./checkIns");
      expect(await applyCheckInPreset(userId, "nope")).toMatchObject({ ok: false });
      // The owner already tracks dizziness, and once tracked fluids but hid the field.
      const dizziness = await addCheckInField(userId, { label: "dizziness", kind: "score" });
      const fluids = await addCheckInField(userId, { label: "Fluids", kind: "number", unit: "ml" });
      if (!dizziness.ok || !fluids.ok) throw new Error("field setup failed");
      await setCheckInFieldRetired(userId, fluids.field.id, true);

      expect(await applyCheckInPreset(userId, "pots")).toEqual({
        ok: true,
        added: ["Brain fog", "Flare today", "Salt", "Compression worn", "Meds taken"],
        restored: ["Fluids"],
        skipped: ["Dizziness"],
      });
      const fields = await listCheckInFields(userId, { includeRetired: true });
      expect(fields.filter((f) => f.label.toLowerCase() === "dizziness")).toHaveLength(1);
      // The restored field keeps the owner's own unit and history.
      expect(fields.filter((f) => f.label === "Fluids")).toEqual([
        expect.objectContaining({ id: fluids.field.id, unit: "ml", retired: false }),
      ]);
      expect(fields.find((f) => f.label === "Salt")).toMatchObject({
        kind: "faces",
        unit: null,
        preset: "pots",
        scoreLabels: ["About 10 mg to 1 g", "About 1 to 3 g", "About 3 to 6 g", "About 6 to 10 g"],
      });
      const brainFog = fields.find((f) => f.label === "Brain fog")!;
      expect(brainFog).toMatchObject({ kind: "score", promptMetrics: ["sleep_duration"] });
      expect(brainFog.scoreLabels).toHaveLength(5);
      expect(fields.at(-1)?.systemKey).toBe("notes");

      // Running it again changes nothing.
      expect(await applyCheckInPreset(userId, "pots")).toMatchObject({ ok: true, added: [], restored: [] });
      expect(await listCheckInFields(userId, { includeRetired: true })).toHaveLength(fields.length);

      // Another account is unaffected.
      expect((await listCheckInFields(legacyUser)).map((f) => f.label)).not.toContain("Salt");
    });

    it("adds a second starter set without repeating the fields two sets share", async () => {
      const { applyCheckInPreset, listCheckInFields } = await import("./checkIns");
      await applyCheckInPreset(userId, "pots");
      expect(await applyCheckInPreset(userId, "fibromyalgia")).toEqual({
        ok: true,
        added: ["Widespread pain", "Stiffness", "Restful sleep"],
        restored: [],
        skipped: ["Brain fog", "Flare today", "Meds taken"],
      });
      expect(await applyCheckInPreset(userId, "everyday")).toMatchObject({
        ok: true,
        added: ["Stress", "Mood", "Caffeine", "Alcohol"],
        skipped: ["Restful sleep"],
      });
      const fields = await listCheckInFields(userId);
      const labels = fields.map((f) => f.label.toLowerCase());
      expect(new Set(labels).size).toBe(labels.length);
      expect(fields.find((f) => f.label === "Restful sleep")).toMatchObject({ kind: "faces", preset: "fibromyalgia" });
      expect(fields.find((f) => f.label === "Caffeine")).toMatchObject({ kind: "number", unit: "cups", preset: "everyday" });
      expect(fields.at(-1)?.systemKey).toBe("notes");
    });

    it("saves faces answers as 1 to 4 and shows them on the day", async () => {
      const { applyCheckInPreset, listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      const { CHECK_IN_JSON } = await import("./checkInJson");
      await applyCheckInPreset(userId, "pots");
      const salt = (await listCheckInFields(userId)).find((f) => f.label === "Salt")!;
      const faceDay = "2026-11-21";
      expect(await saveCheckIn(userId, faceDay, { [salt.id]: "5" })).toMatchObject({ ok: false });
      expect(await saveCheckIn(userId, faceDay, { [salt.id]: "3" })).toMatchObject({ ok: true });
      expect((await readCheckIn(userId, faceDay))?.answers[salt.id]).toEqual({ kind: "faces", score: 3 });
      const { rows } = await pool.query(
        `SELECT ${CHECK_IN_JSON} AS c FROM daily_check_ins c WHERE c.user_id=$1 AND c.local_date=$2`,
        [userId, faceDay],
      );
      expect(rows[0].c.symptoms).toContainEqual({ label: "Salt", kind: "faces", value: 3, unit: null, description: "About 3 to 6 g" });
    });

    it("keeps an exact fluid amount over a range, and a range when that's all there is", async () => {
      const { addCheckInField, readCheckIn, saveCheckIn, setFluidUnit } = await import("./checkIns");
      const { CHECK_IN_JSON } = await import("./checkInJson");
      const owner = randomUUID();
      await pool.query("INSERT INTO users (id,email,display_name) VALUES ($1,$2,'Water')", [owner, `${owner}@example.test`]);
      await setFluidUnit(owner, "oz");
      const water = await addCheckInField(owner, { label: "Water", kind: "number", unit: "oz" });
      if (!water.ok) throw new Error("field setup failed");
      const id = water.field.id;
      const day = "2026-11-20";
      const symptoms = async () =>
        (await pool.query(`SELECT ${CHECK_IN_JSON} AS c FROM daily_check_ins c WHERE user_id = $1`, [owner])).rows[0].c.symptoms;

      let saved = await saveCheckIn(owner, day, { [id]: { number: "", range: "2" } });
      if (!saved.ok) throw new Error(saved.message);
      expect((await readCheckIn(owner, day))!.answers[id]).toEqual({ kind: "range", range: 2 });
      expect(await symptoms()).toEqual([{ label: "Water", kind: "range", value: 2, unit: "oz" }]);

      // A range has no number to convert, so it stays on the same step.
      await setFluidUnit(owner, "L");
      expect(await symptoms()).toEqual([{ label: "Water", kind: "range", value: 2, unit: "L" }]);
      await setFluidUnit(owner, "oz");

      saved = await saveCheckIn(owner, day, { [id]: { number: "40", range: "4" } }, saved.revision);
      if (!saved.ok) throw new Error(saved.message);
      expect((await readCheckIn(owner, day))!.answers[id]).toEqual({ kind: "number", number: 40 });
      expect((await pool.query("SELECT number::text, score FROM check_in_answers WHERE field_id = $1", [id])).rows).toEqual([{ number: "40.00", score: null }]);
      expect(await symptoms()).toEqual([{ label: "Water", kind: "number", value: 40, unit: "oz" }]);

      // Typed on a form that was still showing litres.
      saved = await saveCheckIn(owner, day, { [id]: { number: "1.5", range: "", unit: "L" } }, saved.revision);
      if (!saved.ok) throw new Error(saved.message);
      expect((await readCheckIn(owner, day))!.answers[id]).toEqual({ kind: "number", number: 50.72 });

      saved = await saveCheckIn(owner, day, { [id]: { range: 3 } }, saved.revision);
      expect(saved.ok).toBe(true);
      expect((await readCheckIn(owner, day))!.answers[id]).toEqual({ kind: "range", range: 3 });
      await pool.query("DELETE FROM users WHERE id = $1", [owner]);
    });

    it("switches fluids between litres and ounces, converting saved answers", async () => {
      const { addCheckInField, applyCheckInPreset, getFluidUnit, listCheckInFields, readCheckIn, saveCheckIn, setFluidUnit, updateCheckInField } =
        await import("./checkIns");
      const owner = randomUUID();
      await pool.query("INSERT INTO users (id,email,display_name) VALUES ($1,$2,'Fluids')", [owner, `${owner}@example.test`]);
      expect(await getFluidUnit(owner)).toBe("L");
      await applyCheckInPreset(owner, "pots");
      const water = await addCheckInField(owner, { label: "Water at work", kind: "number", unit: "L" });
      const sodium = await addCheckInField(owner, { label: "Sodium tabs", kind: "number", unit: "g" });
      if (!water.ok || !sodium.ok) throw new Error("field setup failed");
      const fluids = (await listCheckInFields(owner)).find((f) => f.label === "Fluids")!;
      expect(fluids.goal).toBeNull();
      expect(await updateCheckInField(owner, fluids.id, { goal: 2.5 })).toMatchObject({ ok: true, field: { goal: 2.5 } });
      // Renaming keeps the goal, and only fluids can have one.
      expect(await updateCheckInField(owner, fluids.id, { label: "Fluids" })).toMatchObject({ ok: true, field: { goal: 2.5 } });
      await expect(updateCheckInField(owner, sodium.field.id, { goal: 2 })).rejects.toThrow();
      await saveCheckIn(owner, "2026-11-20", { [fluids.id]: "2", [water.field.id]: "0.5", [sodium.field.id]: "3" });

      await setFluidUnit(owner, "oz");
      expect(await getFluidUnit(owner)).toBe("oz");
      let fields = await listCheckInFields(owner);
      expect(fields.find((f) => f.id === fluids.id)?.unit).toBe("oz");
      expect(fields.find((f) => f.id === fluids.id)?.goal).toBe(84.54);
      expect(fields.find((f) => f.id === water.field.id)?.goal).toBeNull();
      expect(fields.find((f) => f.id === sodium.field.id)?.unit).toBe("g");
      let answers = (await readCheckIn(owner, "2026-11-20"))!.answers;
      expect(answers[fluids.id]).toEqual({ kind: "number", number: 67.63 });
      expect(answers[water.field.id]).toEqual({ kind: "number", number: 16.91 });
      expect(answers[sodium.field.id]).toEqual({ kind: "number", number: 3 });

      // Saving the same unit again changes nothing; switching back converts again.
      await setFluidUnit(owner, "oz");
      expect((await readCheckIn(owner, "2026-11-20"))!.answers[fluids.id]).toEqual({ kind: "number", number: 67.63 });
      await setFluidUnit(owner, "L");
      fields = await listCheckInFields(owner);
      expect(fields.find((f) => f.id === fluids.id)).toMatchObject({ unit: "L", goal: 2.5 });
      expect(await updateCheckInField(owner, fluids.id, { goal: null })).toMatchObject({ ok: true, field: { goal: null } });
      answers = (await readCheckIn(owner, "2026-11-20"))!.answers;
      expect(answers[fluids.id]).toEqual({ kind: "number", number: 2 });

      // A new starter set uses the chosen unit, and other accounts are untouched.
      await setFluidUnit(owner, "oz");
      const second = randomUUID();
      await pool.query("INSERT INTO users (id,email,display_name) VALUES ($1,$2,'Second')", [second, `${second}@example.test`]);
      await pool.query("INSERT INTO check_in_settings (user_id, fluid_unit) VALUES ($1,'oz')", [second]);
      await applyCheckInPreset(second, "pots");
      expect((await listCheckInFields(second)).find((f) => f.label === "Fluids")?.unit).toBe("oz");
      expect(await getFluidUnit(userId)).toBe("L");
      await pool.query("DELETE FROM users WHERE id = ANY($1)", [[owner, second]]);
    });

    it("turns an unused POTS Salt number field into faces, leaving one with history alone", async () => {
      const migration = readFileSync(new URL("../../database/migrations/010_check_in_faces_and_fluid_units.sql", import.meta.url), "utf8");
      const update = migration.slice(migration.indexOf("UPDATE check_in_fields f"), migration.indexOf("COMMIT;"));
      const fresh = randomUUID();
      const used = randomUUID();
      for (const id of [fresh, used])
        await pool.query("INSERT INTO users (id,email,display_name) VALUES ($1,$2,'Salt')", [id, `${id}@example.test`]);
      const insertSalt = (owner: string) =>
        pool.query<{ id: string }>(
          "INSERT INTO check_in_fields (user_id,label,kind,unit,position,preset) VALUES ($1,'Salt','number','g',5,'pots') RETURNING id",
          [owner],
        );
      await insertSalt(fresh);
      const usedSalt = (await insertSalt(used)).rows[0].id;
      await pool.query("INSERT INTO daily_check_ins (user_id, local_date) VALUES ($1,'2026-11-20')", [used]);
      await pool.query("INSERT INTO check_in_answers (user_id, local_date, field_id, number) VALUES ($1,'2026-11-20',$2,4.5)", [used, usedSalt]);
      await pool.query(update);
      const { rows } = await pool.query(
        "SELECT user_id, kind, unit, cardinality(score_labels) AS labels FROM check_in_fields WHERE label='Salt' AND user_id = ANY($1)",
        [[fresh, used]],
      );
      expect(rows.find((r) => r.user_id === fresh)).toMatchObject({ kind: "faces", unit: null, labels: 4 });
      expect(rows.find((r) => r.user_id === used)).toMatchObject({ kind: "number", unit: "g", labels: null });
      await pool.query("DELETE FROM users WHERE id = ANY($1)", [[fresh, used]]);
    });

    it("lets only one of two first saves for the same day win", async () => {
      const { listCheckInFields, readCheckIn, saveCheckIn } = await import("./checkIns");
      const energy = (await listCheckInFields(userId)).find((f) => f.systemKey === "energy")!;
      const race = "2026-11-23";
      const results = await Promise.all([
        saveCheckIn(userId, race, { [energy.id]: "2" }),
        saveCheckIn(userId, race, { [energy.id]: "5" }),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.find((r) => !r.ok)).toMatchObject({ message: /Reload/ });
      const winner = results.findIndex((r) => r.ok);
      expect((await readCheckIn(userId, race))?.answers[energy.id]).toEqual({
        kind: "score",
        score: winner === 0 ? 2 : 5,
      });
    });

    it("defaults the check-in time to evening and removes everything with the account", async () => {
      const { getCheckInTime, setCheckInTime, saveCheckIn, listCheckInFields } = await import("./checkIns");
      expect(await getCheckInTime(userId)).toBe("evening");
      await setCheckInTime(userId, "morning");
      expect(await getCheckInTime(userId)).toBe("morning");
      const [energy] = await listCheckInFields(userId);
      await saveCheckIn(userId, day, { [energy.id]: "3" });
      await pool.query("DELETE FROM users WHERE id=$1", [userId]);
      for (const table of ["check_in_fields", "check_in_answers", "check_in_settings"]) {
        const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id=$1`, [userId]);
        expect(rows[0].n).toBe(0);
      }
    });
  });

  it("saves, replaces and removes a profile photo, keeping users.image in step", async () => {
    const { saveProfilePhoto, readProfilePhoto, removeProfilePhoto } = await import("./profilePhotoRepository");
    const first = await saveProfilePhoto(userId, "image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 1]));
    const second = await saveProfilePhoto(userId, "image/webp", new Uint8Array([82, 73, 70, 70, 2]));
    expect(second).toMatch(/^\/api\/profile-photo\?v=\d+$/);
    expect((await readProfilePhoto(userId))).toMatchObject({ content_type: "image/webp", data: Buffer.from([82, 73, 70, 70, 2]) });
    const { rows } = await pool.query("SELECT image FROM users WHERE id=$1", [userId]);
    expect(rows[0].image).toBe(second);
    expect(first).toMatch(/^\/api\/profile-photo/);
    await expect(
      pool.query("INSERT INTO profile_photos (user_id, content_type, data) VALUES ($1, 'image/svg+xml', '\\x00')", [userId]),
    ).rejects.toThrow();
    await removeProfilePhoto(userId);
    expect(await readProfilePhoto(userId)).toBeNull();
    expect((await pool.query("SELECT image FROM users WHERE id=$1", [userId])).rows[0].image).toBeNull();
    await saveProfilePhoto(userId, "image/png", new Uint8Array([0x89, 80, 78, 71]));
    await pool.query("DELETE FROM users WHERE id=$1", [userId]);
    expect((await pool.query("SELECT count(*)::int AS n FROM profile_photos WHERE user_id=$1", [userId])).rows[0].n).toBe(0);
  });

  describe("phone app API (T275)", () => {
    it("marks stale saves as conflicts so the API can answer 409", async () => {
      const { listCheckInFields, saveCheckIn } = await import("./checkIns");
      const [energy] = await listCheckInFields(userId);
      const first = await saveCheckIn(userId, "2026-11-25", { [energy.id]: 3 });
      expect(first).toMatchObject({ ok: true });
      expect(await saveCheckIn(userId, "2026-11-25", { [energy.id]: 4 })).toMatchObject({ ok: false, conflict: true });
      expect(await saveCheckIn(userId, "2026-11-25", { [energy.id]: 4 }, "2000-01-01")).toMatchObject({ conflict: true });
      expect(await saveCheckIn(userId, "2026-11-25", { [energy.id]: 9 }, first.ok ? first.revision : "")).toEqual({
        ok: false,
        message: expect.stringMatching(/1 to 5/),
      });
      // JSON values (numbers, booleans) save the same as form strings.
      const fields = await listCheckInFields(userId);
      const notes = fields.find((f) => f.systemKey === "notes")!;
      expect(
        await saveCheckIn(userId, "2026-11-25", { [energy.id]: 4, [notes.id]: { tags: ["travel"], note: "Flight" } }, first.ok ? first.revision : ""),
      ).toMatchObject({ ok: true });
    });

    it("builds today's summary from the owner's own records only", async () => {
      const { insertDailyMetrics } = await import("./metricsRepository");
      const { saveVitals } = await import("./vitalsRepository");
      const { listCheckInFields, saveCheckIn } = await import("./checkIns");
      const { readTodaySummary } = await import("./todaySummary");
      const today = "2026-12-10";
      const days = Array.from({ length: 21 }, (_, i) => {
        const d = new Date(Date.UTC(2026, 10, 20 + i));
        return d.toISOString().slice(0, 10);
      });
      expect(days.at(-1)).toBe(today);
      await insertDailyMetrics(
        userId,
        days.map((date, i) => makeMetric(date, { readinessScore: date === today ? 82 : 70 + (i % 3) })),
      );
      await saveVitals(
        userId,
        days.map((date) => ({ date, hrv: date === today ? 20 : 50 + (date.charCodeAt(9) % 5), restingHeartRate: 60 })),
      );
      const [energy] = await listCheckInFields(userId);
      await saveCheckIn(userId, today, { [energy.id]: 2 });

      const other = randomUUID();
      await pool.query("INSERT INTO users (id, email, display_name) VALUES ($1, $2, 'Other')", [other, `${other}@example.com`]);
      await insertDailyMetrics(other, [makeMetric("2026-12-11", { readinessScore: 10 })]);

      const summary = await readTodaySummary(userId, today, new Date(`${today}T20:00:00Z`));
      expect(summary).toMatchObject({
        date: today,
        latestMetricsDate: today,
        metrics: { steps: 1000, readinessScore: 82 },
        readiness: { tone: "good", headline: "Ready to train", score: 82, versusMedian: 11 },
        vitals: {
          hrv: { value: 20, status: "below" },
          restingHeartRate: { value: 60, status: "usual" },
          sleepMinutes: null,
        },
        checkIn: { date: today, summary: "Energy 2/5", answers: { [energy.id]: { kind: "score", score: 2 } } },
      });
      expect(summary.prompts).toEqual([
        expect.objectContaining({ metric: "hrv", direction: "below", fieldId: energy.id }),
      ]);

      // An earlier day ignores later records, and a day with nothing saved still answers.
      const earlier = await readTodaySummary(userId, "2026-12-01", new Date(`${today}T20:00:00Z`));
      expect(earlier).toMatchObject({ metrics: { readinessScore: expect.any(Number) }, checkIn: null, prompts: [] });
      const empty = await readTodaySummary(other, "2026-12-12", new Date("2026-12-12T08:00:00Z"));
      expect(empty).toMatchObject({
        latestMetricsDate: "2026-12-11",
        metrics: null,
        readiness: { tone: "none", score: null },
        vitals: { hrv: null, restingHeartRate: null, sleepMinutes: null },
        checkIn: null,
        prompts: [],
      });
    });
  });

  describe("saved analysis results", () => {
    const records = async () => {
      const analysis = await import("./analysis/analysisResults");
      return { ...analysis, current: async () => analysis.readAnalyses(userId, await analysis.readAnalysisInput(userId)) };
    };
    const saved = async () =>
      (await pool.query("SELECT analysis, method_version, input_fingerprint, as_of::text, result, xmin::text FROM analysis_results WHERE user_id=$1 ORDER BY analysis", [userId])).rows;
    // Copies the seeded demo person's six weeks to this test's own account.
    const fill = async () => {
      const demo = (await pool.query("SELECT id FROM users WHERE email='demo@baseline.example'")).rows[0].id;
      const { readDailyMetrics, insertDailyMetrics } = await import("./metricsRepository");
      const days = (await readDailyMetrics(demo)).map((day) => ({ ...day, source: "apple_health" as const }));
      await insertDailyMetrics(userId, days);
      await pool.query(
        "INSERT INTO daily_check_ins(user_id,local_date,energy,soreness,note) SELECT $1,local_date,energy,soreness,'' FROM daily_check_ins WHERE user_id=$2 AND (energy IS NOT NULL OR soreness IS NOT NULL)",
        [userId, demo],
      );
      return days;
    };

    it("tells the phone how check-ins are adding up", async () => {
      const { readCheckInProgress } = await import("./checkInProgress");
      const today = "2026-12-21";
      expect(await readCheckInProgress(userId, today)).toMatchObject({ checkIns: 0, note: null, patterns: { status: "collecting", days: 0, needsDays: 28, dateCounts: false, readingDays: 0, found: [] } });

      const { listCheckInFields, saveCheckIn } = await import("./checkIns");
      const fields = await listCheckInFields(userId);
      const energy = fields.find((f) => f.systemKey === "energy")!.id;
      const notes = fields.find((f) => f.systemKey === "notes")!.id;
      expect((await saveCheckIn(userId, today, { [notes]: { tags: ["travel"], note: "" } })).ok).toBe(true);
      expect((await saveCheckIn(userId, "2026-12-20", { [energy]: 3 })).ok).toBe(true);
      // A note alone is a check-in, but there's no score to compare.
      expect(await readCheckInProgress(userId, today)).toMatchObject({ checkIns: 2, note: { kind: "count" }, patterns: { days: 1, dateCounts: false } });
      expect(await readCheckInProgress(userId, "2026-12-20")).toMatchObject({ checkIns: 2, note: { kind: "count" }, patterns: { dateCounts: true } });
      expect((await readCheckInProgress(userId, "2026-12-19")).note).toBeNull();
    });

    it("has enough to look for patterns after six weeks", async () => {
      const days = await fill();
      const { readCheckInProgress } = await import("./checkInProgress");
      const { patterns, note } = await readCheckInProgress(userId, days[days.length - 1].date);
      expect(patterns.status).toBe("ready");
      expect(patterns.readingDays).toBeGreaterThanOrEqual(patterns.needsReadingDays);
      expect(note).not.toBeNull();
    });

    it("saves the same answer the calculation gives, and reuses it until a record changes", async () => {
      const days = await fill();
      const { current, readAnalysisInput } = await records();
      const { runAnalyses } = await import("./analysis/analyses");
      const first = await current();
      expect(first.afterTraining.curves.length).toBeGreaterThan(0);
      expect(first).toEqual(JSON.parse(JSON.stringify(runAnalyses(await readAnalysisInput(userId)))));
      const rows = await saved();
      expect(rows.map((r) => r.analysis)).toEqual(["afterTraining", "flares", "linesUp", "sameEffort"]);
      expect(rows[0].result).toEqual(first.afterTraining);

      expect(await current()).toEqual(first);
      expect(await saved()).toEqual(rows);

      const last = days[days.length - 1].date;
      await pool.query("UPDATE daily_check_ins SET energy = CASE WHEN energy = 1 THEN 2 ELSE 1 END WHERE user_id=$1 AND local_date=(SELECT max(local_date) FROM daily_check_ins WHERE user_id=$1 AND energy IS NOT NULL AND local_date <= $2)", [userId, last]);
      await current();
      expect((await saved())[0].input_fingerprint).not.toBe(rows[0].input_fingerprint);
    });

    it("replaces a result saved by an older method", async () => {
      await fill();
      const { current } = await records();
      const first = await current();
      await pool.query("UPDATE analysis_results SET method_version = 99, result = '{}' WHERE user_id=$1", [userId]);
      expect(await current()).toEqual(first);
      const { METHODS } = await import("./analysis/analyses");
      expect((await saved()).map((r) => r.method_version).sort()).toEqual(Object.values(METHODS).map((m) => m.version).sort());
    });

    it("keeps nothing once the records are gone, even from a run that started before the deletion", async () => {
      await fill();
      const { deleteAllRecords } = await import("./deleteAllData");
      const { current, readAnalyses, readAnalysisInput } = await records();
      const before = await readAnalysisInput(userId);
      await current();
      expect(await saved()).toHaveLength(4);
      await deleteAllRecords(userId);
      expect(await saved()).toEqual([]);
      await readAnalyses(userId, before);
      expect(await saved()).toEqual([]);

      await fill();
      await current();
      await pool.query("DELETE FROM daily_check_ins WHERE user_id=$1", [userId]);
      expect((await current()).linesUp).toEqual({ status: "collecting", days: 0 });
      expect(await saved()).toEqual([]);
    });

    it("still answers when the results table is missing", async () => {
      await fill();
      const { current } = await records();
      const first = await current();
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      await pool.query("ALTER TABLE analysis_results RENAME TO analysis_results_away");
      try {
        expect(await current()).toEqual(first);
      } finally {
        await pool.query("ALTER TABLE analysis_results_away RENAME TO analysis_results");
        errors.mockRestore();
      }
    });
  });

  describe("device sync", () => {
    const now = new Date("2026-12-10T18:00:00Z");
    const tokens = { accessToken: "access-1", refreshToken: "refresh-1", expiresAt: new Date(Date.now() + 86_400_000) };
    let oura: Record<"daily_activity" | "sleep" | "session", object[]>;
    let requests: { url: string; body: string; auth: string | null }[];
    let tokenAnswer: () => Response;
    let dataAnswer: (() => Response) | null;

    beforeEach(() => {
      process.env.DEVICE_SYNC_KEY = Buffer.alloc(32, 7).toString("base64");
      process.env.OURA_CLIENT_ID = "client";
      process.env.OURA_CLIENT_SECRET = "secret";
      oura = { daily_activity: [], sleep: [], session: [] };
      requests = [];
      dataAnswer = null;
      tokenAnswer = () => Response.json({ access_token: "access-2", refresh_token: "refresh-2", expires_in: 86_400 });
      vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
        const url = new URL(input);
        requests.push({ url: input, body: String(init.body ?? ""), auth: new Headers(init.headers).get("authorization") });
        if (url.pathname === "/oauth/token") return tokenAnswer();
        if (url.pathname === "/oauth/revoke") return new Response(null);
        return dataAnswer?.() ?? Response.json({ data: oura[url.pathname.split("/").pop() as keyof typeof oura], next_token: null });
      });
    });
    afterEach(() => vi.unstubAllGlobals());

    const activity = (day: string, steps: number) => ({ day, steps, active_calories: 300 });
    const night = (day: string, minutes: number) => ({
      day, type: "long_sleep", total_sleep_duration: minutes * 60, average_hrv: 42, lowest_heart_rate: 51,
    });
    const setUp = async () => {
      const sync = await import("./deviceSync/sync");
      const { readDailyMetrics } = await import("./metricsRepository");
      await sync.connectOura(userId, tokens);
      return { ...sync, days: () => readDailyMetrics(userId) };
    };
    const connection = async () =>
      (await pool.query("SELECT * FROM provider_connections WHERE user_id=$1", [userId])).rows[0];

    it("saves what the phone reads from Apple Health, until it's disconnected", async () => {
      const { connectAppleHealth, disconnectAppleHealth, saveAppleHealth } = await import("./deviceSync/appleHealth");
      const { deleteAllRecords } = await import("./deleteAllData");
      const { insertDailyMetrics, readDailyMetrics } = await import("./metricsRepository");
      const day = (date: string, steps: number, restMinutes: number | null = null) =>
        ({ date, steps, moveCalories: null, restMinutes, breatheMinutes: null });
      const run = { date: "2026-12-10", startedAt: "2026-12-10T17:00:00.000Z", name: "Run", minutes: 30 };
      const batch = {
        days: [day("2026-12-09", 9999, 430), day("2026-12-10", 2000)],
        vitals: [{ date: "2026-12-10", hrv: 48, restingHeartRate: 57 }],
        workouts: [run],
      };
      const activities = { activities: [], stepActivities: [], restPeriods: [], breathworkSessions: [] };
      await insertDailyMetrics(userId, [makeMetric("2026-12-09", { ...activities, source: "garmin", steps: 5000, restMinutes: null })]);

      expect(await saveAppleHealth(userId, batch)).toBeNull();
      await connectAppleHealth(userId);
      await connectAppleHealth(userId);
      expect(await saveAppleHealth(userId, batch)).toEqual({ changedDays: 2 });
      expect(await saveAppleHealth(userId, { ...batch, days: [day("2026-12-10", 7000, 420)], workouts: [{ ...run, minutes: 31 }] })).toEqual({ changedDays: 1 });
      expect(await readDailyMetrics(userId)).toMatchObject([
        { date: "2026-12-09", source: "garmin", steps: 5000, restMinutes: 430 },
        { date: "2026-12-10", source: "apple_health", steps: 7000, restMinutes: 420 },
      ]);
      const count = async (sql: string) => (await pool.query(sql, [userId])).rows[0];
      expect(await count("SELECT count(*)::int AS n, max(duration_seconds)::int AS seconds FROM activities WHERE user_id=$1")).toEqual({ n: 1, seconds: 1860 });
      expect(await count("SELECT count(*)::int AS n FROM daily_metric_aggregates WHERE user_id=$1")).toEqual({ n: 2 });
      expect((await connection()).last_successful_sync_at).not.toBeNull();

      // Deleting everything on the website also stops the phone from sending it all back.
      await deleteAllRecords(userId);
      expect(await saveAppleHealth(userId, batch)).toBeNull();
      expect(await readDailyMetrics(userId)).toEqual([]);

      await connectAppleHealth(userId);
      await saveAppleHealth(userId, batch);
      await disconnectAppleHealth(userId);
      expect(await saveAppleHealth(userId, batch)).toBeNull();
      expect(await readDailyMetrics(userId)).toHaveLength(2);
    });

    it("keeps today's numbers current without touching other sources or corrected days", async () => {
      const { insertDailyMetrics } = await import("./metricsRepository");
      const { changeDay } = await import("./journal");
      const { syncConnection, days } = await setUp();
      const apple = { source: "apple_health" as const, activities: [], stepActivities: [], restPeriods: [], breathworkSessions: [] };
      await insertDailyMetrics(userId, [makeMetric("2026-12-08", { ...apple, steps: 9000, restMinutes: null })]);
      oura.daily_activity = [activity("2026-12-08", 100), activity("2026-12-09", 5000), activity("2026-12-10", 2000)];
      oura.sleep = [night("2026-12-08", 400), night("2026-12-10", 420)];
      oura.session = [{ id: "s", day: "2026-12-10", type: "breathing", start_datetime: "2026-12-10T07:00:00-10:00", end_datetime: "2026-12-10T07:10:00-10:00" }];
      expect(await syncConnection(userId, "oura", { now })).toEqual({ provider: "oura", changedDays: 3, error: null });

      const saved = await pool.query("SELECT updated_at::text AS r FROM daily_metrics WHERE user_id=$1 AND metric_date='2026-12-09'", [userId]);
      expect(await changeDay(userId, entry({ date: "2026-12-09", action: "metric", steps: "5500", calories: "300", rest: "", breathe: "", revision: saved.rows[0].r }))).toBe("Saved.");

      oura.daily_activity = [activity("2026-12-08", 200), activity("2026-12-09", 6000), activity("2026-12-10", 7000)];
      oura.session = [{ ...oura.session[0], end_datetime: "2026-12-10T07:15:00-10:00" }];
      expect((await syncConnection(userId, "oura", { now }))?.changedDays).toBe(1);
      expect(await days()).toMatchObject([
        { date: "2026-12-08", source: "apple_health", steps: 9000, restMinutes: 400 },
        { date: "2026-12-09", steps: 5500, manuallyCorrected: true },
        { date: "2026-12-10", source: "oura", steps: 7000, restMinutes: 420, breatheMinutes: 15, breathworkSessions: [{ durationMinutes: 15 }] },
      ]);
      expect((await syncConnection(userId, "oura", { now }))?.changedDays).toBe(0);
    });

    it("doesn't bring back a day its owner deleted", async () => {
      const { syncConnection, days } = await setUp();
      oura.daily_activity = [activity("2026-12-09", 5000)];
      await syncConnection(userId, "oura", { now });
      await pool.query("DELETE FROM daily_metrics WHERE user_id=$1", [userId]);
      expect((await syncConnection(userId, "oura", { now }))?.changedDays).toBe(0);
      expect(await days()).toEqual([]);
    });

    it("keeps each service's heart readings from replacing the other's", async () => {
      const { saveVitals } = await import("./vitalsRepository");
      const { syncConnection } = await setUp();
      await saveVitals(userId, [{ date: "2026-12-10", hrv: 60, restingHeartRate: null }], "garmin");
      oura.sleep = [night("2026-12-10", 420)];
      await syncConnection(userId, "oura", { now });
      const { rows } = await pool.query("SELECT metric_key, value::float FROM daily_metric_aggregates WHERE user_id=$1 ORDER BY 1", [userId]);
      expect(rows).toEqual([{ metric_key: "hrv_rmssd", value: 60 }, { metric_key: "resting_heart_rate", value: 51 }]);
    });

    it("stores access encrypted, renews it once and asks for a new connection when Oura refuses", async () => {
      const { syncConnection } = await setUp();
      const stored = await connection();
      expect(stored.access_token_ciphertext.toString("latin1")).not.toContain("access-1");
      expect(stored.refresh_token_ciphertext.toString("latin1")).not.toContain("refresh-1");

      await pool.query("UPDATE provider_connections SET token_expires_at = now() WHERE user_id=$1", [userId]);
      expect((await syncConnection(userId, "oura", { now }))?.error).toBeNull();
      expect(requests[0].body).toContain("refresh_token=refresh-1");
      expect(requests[1].auth).toBe("Bearer access-2");

      requests = [];
      await pool.query("UPDATE provider_connections SET token_expires_at = now() WHERE user_id=$1", [userId]);
      tokenAnswer = () => Response.json({ error: "invalid_grant" }, { status: 400 });
      expect((await syncConnection(userId, "oura", { now }))?.error).toBe("reauthorize");
      expect(requests[0].body).toContain("refresh_token=refresh-2");
      expect(await connection()).toMatchObject({ status: "reauthorization_required", last_error_code: "reauthorize", sync_lease_until: null });
      expect(await syncConnection(userId, "oura", { now })).toBeNull();
    });

    it("runs one sync at a time, and stays connected through a passing outage", async () => {
      const { syncConnection } = await setUp();
      const results = await Promise.all([syncConnection(userId, "oura", { now }), syncConnection(userId, "oura", { now })]);
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await syncConnection(userId, "oura", { now, minMinutes: 60 })).toBeNull();
      dataAnswer = () => new Response("down", { status: 502 });
      expect((await syncConnection(userId, "oura", { now }))?.error).toBe("unavailable");
      expect(await connection()).toMatchObject({ status: "connected", last_error_code: "unavailable" });
    });

    it("saves nothing if the data is deleted while a sync is running", async () => {
      const { deleteAllRecords } = await import("./deleteAllData");
      const { syncConnection, days } = await setUp();
      oura.daily_activity = [activity("2026-12-09", 5000)];
      const stub = globalThis.fetch;
      let deleted = false;
      vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
        const response = await stub(input, init);
        if (!deleted) {
          deleted = true;
          await deleteAllRecords(userId);
        }
        return response;
      });
      expect(await syncConnection(userId, "oura", { now })).toBeNull();
      expect(await days()).toEqual([]);
      expect(await connection()).toBeUndefined();
    });

    it("disconnects at Oura too and keeps saved days", async () => {
      const { syncConnection, disconnect, listConnections, days } = await setUp();
      oura.daily_activity = [activity("2026-12-09", 5000)];
      await syncConnection(userId, "oura", { now });
      await disconnect(userId, "oura");
      expect(requests.at(-1)?.url).toContain("/oauth/revoke?access_token=access-1");
      expect(await listConnections(userId)).toEqual([]);
      expect(await days()).toHaveLength(1);
    });
  });

  // Last, because it clears out every account but the demo one.
  it("counts use only once started, never for people who said no, and reports totals", async () => {
    const usage = await import("./usageCounts");
    const { deleteAllRecords } = await import("./deleteAllData");
    const days = async (owner: string) =>
      (await pool.query("SELECT day::text AS day, feature FROM usage_days WHERE user_id = $1 ORDER BY day, feature", [owner])).rows;
    const daysAgo = async (n: number) =>
      (await pool.query("SELECT ((now() AT TIME ZONE 'utc')::date - $1::int)::text AS day", [n])).rows[0].day as string;
    const today = await daysAgo(0);
    const tester = async (joinedDaysAgo: number, verified = true) => {
      const id = randomUUID();
      await pool.query(
        "INSERT INTO users (id, email, display_name, email_verified, created_at) VALUES ($1, $2, 'Tester', $3, now() - make_interval(days => $4))",
        [id, `${id}@example.com`, verified, joinedDaysAgo],
      );
      return id;
    };
    const used = (owner: string, ago: number, feature: string) =>
      pool.query("INSERT INTO usage_days VALUES ($1, (now() AT TIME ZONE 'utc')::date - $2::int, $3)", [owner, ago, feature]);

    const kept = process.env.BASELINE_OWNER_EMAIL;
    await pool.query("DELETE FROM users WHERE email <> 'demo@baseline.example'");
    const ownerId = await tester(100);
    process.env.BASELINE_OWNER_EMAIL = `${ownerId}@example.com`;
    try {
      const back = await tester(30);
      const gone = await tester(30);
      const fresh = await tester(3);
      await tester(3, false);

      // Off until the owner starts it: no use and no errors are kept.
      await usage.countUse(back, "dashboard");
      await usage.countError("/home", "Error");
      expect(await usage.isCounted(back)).toBe(false);
      expect(await days(back)).toEqual([]);
      expect(await usage.readUsageReport()).toMatchObject({ enabled: false, since: null, accounts: 4, errors: [] });

      await usage.setCounting(true);
      await usage.countUse(back, "dashboard", "check_in");
      await usage.countUse(back, "dashboard");
      expect(await days(back)).toEqual([{ day: today, feature: "check_in" }, { day: today, feature: "dashboard" }]);
      const demo = (await pool.query("SELECT id FROM users WHERE email = 'demo@baseline.example'")).rows[0].id;
      for (const skipped of [ownerId, demo]) {
        await usage.countUse(skipped, "dashboard");
        expect(await days(skipped)).toEqual([]);
      }

      // Pretend counting has been on for 40 days: one person came back in week 2, one never did.
      await pool.query("UPDATE usage_counting SET since = (now() AT TIME ZONE 'utc')::date - 40");
      await used(back, 16, "journal"); // day 14, the last of week 2
      await used(gone, 23, "import"); // day 7 is still week 1
      await usage.countError("/home/journal", "Error");
      await usage.countError("/home/journal", "Error");
      const report = await usage.readUsageReport();
      expect(report).toMatchObject({
        enabled: true,
        since: await daysAgo(40),
        accounts: 4,
        optedOut: 0,
        testers: 3,
        week2: { returned: 1, of: 2 },
        features: { dashboard: 1, check_in: 1, journal: 1, import: 1 },
        errors: [{ place: "/home/journal", kind: "Error", times: 2 }],
      });
      // Days 0-6, 7-13, 14-20, 21-27, 28-34 and 35-41 ago, oldest first.
      expect(report.weeks.map((week) => week.active)).toEqual([0, 0, 1, 1, 0, 1]);
      expect(report.weeks.at(-1)!.from).toBe(await daysAgo(6));

      // Turning it off deletes the counts and stops new ones.
      await usage.saveUsageChoice(back, false);
      await usage.countUse(back, "dashboard");
      expect(await days(back)).toEqual([]);
      expect(await usage.readUsageChoice(back)).toBe(false);
      expect(await usage.readUsageReport()).toMatchObject({ optedOut: 1, testers: 2 });
      // Delete all data removes counts too, and doesn't turn counting back on for someone who said no.
      await usage.countUse(fresh, "journal");
      await deleteAllRecords(fresh);
      await deleteAllRecords(back);
      expect(await days(fresh)).toEqual([]);
      expect(await usage.readUsageChoice(fresh)).toBe(true);
      expect(await usage.readUsageChoice(back)).toBe(false);

      // Old counts go after 12 months.
      await used(gone, 400, "journal");
      await usage.tidyUsage();
      expect(await days(gone)).toEqual([{ day: await daysAgo(23), feature: "import" }]);

      // Deleting the account takes the rest.
      await pool.query("DELETE FROM users WHERE id = $1", [gone]);
      expect(await days(gone)).toEqual([]);
    } finally {
      await usage.setCounting(false);
      if (kept === undefined) delete process.env.BASELINE_OWNER_EMAIL;
      else process.env.BASELINE_OWNER_EMAIL = kept;
    }
  });
});
