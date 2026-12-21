import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readGarmin, garminToken } from "./garmin";
import { fetchOura } from "./oura";
import { finishFlow, startFlow } from "./ouraFlow";
import { canStoreSecrets, decryptSecret, encryptSecret } from "./secrets";

beforeEach(() => vi.stubEnv("DEVICE_SYNC_KEY", Buffer.alloc(32, 1).toString("base64")));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("only decrypts a secret for the person and purpose it was saved for", () => {
  const saved = encryptSecret("token", "user-1:oura:access");
  expect(decryptSecret(saved, "user-1:oura:access")).toBe("token");
  expect(() => decryptSecret(saved, "user-2:oura:access")).toThrow();
  vi.stubEnv("DEVICE_SYNC_KEY", "too-short");
  expect(canStoreSecrets()).toBe(false);
});

it("accepts Oura's answer only in the browser and account that asked", () => {
  const { cookie, state, verifier } = startFlow("user-1");
  expect(finishFlow(cookie, state, "user-1")).toBe(verifier);
  expect(finishFlow(cookie, state, "user-2")).toBeNull();
  expect(finishFlow(cookie, "other", "user-1")).toBeNull();
  expect(finishFlow(undefined, state, "user-1")).toBeNull();
  vi.useFakeTimers({ now: Date.now() + 11 * 60_000 });
  expect(finishFlow(cookie, state, "user-1")).toBeNull();
  vi.useRealTimers();
});

it("follows Oura's pages and carries on without data the person didn't share", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    asked.push(url.pathname + url.search);
    if (url.pathname.endsWith("/session")) return new Response(null, { status: 403 });
    if (url.pathname.endsWith("/sleep")) return Response.json({ data: [], next_token: null });
    return url.searchParams.get("next_token")
      ? Response.json({ data: [{ day: "2026-12-03", steps: 20, active_calories: 1 }], next_token: null })
      : Response.json({ data: [{ day: "2026-11-30", steps: 5, active_calories: 1 }, { day: "2026-12-01", steps: 10, active_calories: 1 }], next_token: "p2" });
  });
  const { days } = await fetchOura("token", "2026-12-01", "2026-12-03");
  // The day before the range is asked for but not kept.
  expect(days.map((day) => [day.date, day.steps])).toEqual([["2026-12-01", 10], ["2026-12-03", 20]]);
  expect(asked[0]).toContain("start_date=2026-11-30&end_date=2026-12-04");

  vi.stubGlobal("fetch", async () => new Response(null, { status: 403 }));
  await expect(fetchOura("token", "2026-12-01", "2026-12-03")).rejects.toMatchObject({ code: "no_access" });
});

it("reads Garmin days, nights, HRV and breathwork", () => {
  const { days, vitals } = readGarmin([
    {
      summaries: {
        data: [
          { calendarDate: "2026-12-01", movement: { steps: { value: 8000 } }, calories: { burnedActive: 410 }, heartRate: { restingValue: 52 } },
          { calendarDate: "2026-12-02", movement: { steps: { value: 0 } }, calories: { burnedActive: 0 }, heartRate: null },
        ],
      },
      sleep: [
        { calendarDate: "2026-12-01", deepSleepSeconds: 3600, lightSleepSeconds: 14400, remSleepSeconds: 7200, awakeSleepSeconds: 900 },
        { calendarDate: null, deepSleepSeconds: null },
      ],
      hrv: { hrvSummaries: [{ calendarDate: "2026-12-01", lastNightAvg: 47 }] },
      activities: [
        { activityId: 1, activityName: "Box breathing", activityType: { typeKey: "breathwork" }, startTimeLocal: "2026-12-01 07:00:00", duration: 600 },
        { activityId: 2, activityType: { typeKey: "running" }, startTimeLocal: "2026-12-01 08:00:00", duration: 1800 },
      ],
    },
    { summaries: null, sleep: null, hrv: null, activities: null },
  ]);
  expect(days).toEqual([
    {
      date: "2026-12-01", steps: 8000, moveCalories: 410, restMinutes: 420, breatheMinutes: 10,
      breathworkSessions: [{ id: "1", name: "Box breathing", durationMinutes: 10 }],
    },
  ]);
  expect(vitals).toEqual([{ date: "2026-12-01", hrv: 47, restingHeartRate: 52 }]);
});

it("treats an unexpected Garmin answer as a failed sync, not an empty day", async () => {
  expect(() => readGarmin([{ summaries: { data: "?" }, sleep: null, hrv: null, activities: null }])).toThrow();
  vi.stubGlobal("fetch", async () => new Response("<html>sign in</html>"));
  await expect(garminToken("key")).rejects.toMatchObject({ code: "unavailable" });
});
