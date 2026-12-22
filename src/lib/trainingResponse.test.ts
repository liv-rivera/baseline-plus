import { describe, expect, it } from "vitest";
import type { CheckInSymptom, DailyMetrics, DatedCheckIn } from "@/types/metrics";
import { generateSampleMetrics } from "./sampleData";
import { trainingResponse } from "./trainingResponse";

const date = (i: number) => new Date(Date.UTC(2026, 8, 1 + i, 12)).toISOString().slice(0, 10);
const metric = (i: number, minutes: number): DailyMetrics => ({
  date: date(i),
  source: "apple_health",
  steps: 1,
  moveCalories: 1,
  restMinutes: null,
  breatheMinutes: null,
  readinessScore: null,
  activities: minutes ? [{ id: "a", name: "Easy run", durationMinutes: minutes, calories: 1 }] : [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
});
const checkIn = (i: number, dizziness: number, extra: CheckInSymptom[] = [], soreness: number | null = null): DatedCheckIn => ({
  date: date(i),
  checkIn: { energy: null, soreness, symptoms: [{ label: "Dizziness", kind: "score", value: dizziness }, ...extra] },
});
const days = (n: number) => Array.from({ length: n }, (_, i) => i);
/** An eight-day pattern: a long run, then three days off, a short run, then three days off. */
const minutes = (i: number) => (i % 8 === 0 ? 60 : i % 8 === 4 ? 20 : 0);
const metrics = days(80).map((i) => metric(i, minutes(i)));

describe("trainingResponse", () => {
  it("finds a rise that only arrives two days later", () => {
    const [curve] = trainingResponse({ metrics, checkIns: days(80).map((i) => checkIn(i, i % 8 === 2 ? 4 : 2)) }).curves;
    expect(curve.field).toBe("Dizziness");
    expect(curve.rise).toMatchObject({ day: 2 });
    expect(curve.bigger[1]).toBe(0);
    expect(curve.bigger[2]).toBe(2);
  });

  it("says nothing when symptoms don't follow training", () => {
    const { curves, groups } = trainingResponse({ metrics, checkIns: days(80).map((i) => checkIn(i, 2 + (i % 3 === 0 ? 1 : 0))) });
    expect(curves.every((c) => c.rise === null)).toBe(true);
    expect(groups.map((g) => g.label)).toEqual(["No training", "Up to 40 min", "Over 40 min"]);
  });

  it("doesn't blame training for someone who only trains on good days", () => {
    // Slow swings between 1 and 5, with training on the good days. Symptoms rise after it on their own.
    const level = (i: number) => Math.round(3 + 2 * Math.sin(i / 3));
    const rows = days(90).map((i) => metric(i, level(i) <= 2 ? 60 : level(i) === 3 ? 20 : 0));
    expect(trainingResponse({ metrics: rows, checkIns: days(90).map((i) => checkIn(i, level(i))) }).curves.every((c) => c.rise === null)).toBe(true);
  });

  it("counts how often symptoms went up by session size, and when they settled", () => {
    const { groups, sessions } = trainingResponse({ metrics, checkIns: days(80).map((i) => checkIn(i, [1, 2].includes(i % 8) ? 4 : 2)) });
    expect(groups.find((g) => g.label === "Over 40 min")).toMatchObject({ up: 9, days: 9 });
    expect(groups.find((g) => g.label === "Up to 40 min")).toMatchObject({ up: 0 });
    expect(sessions.find((s) => s.minutes === 60)).toMatchObject({ result: "up", fields: ["Dizziness"], settledAfter: 3 });
    expect(sessions.find((s) => s.minutes === 20)).toMatchObject({ result: "steady", settledAfter: null });
  });

  it("doesn't count soreness, but does count a flare that starts", () => {
    const sore = trainingResponse({ metrics, checkIns: days(80).map((i) => checkIn(i, 2, [], i % 8 === 1 ? 5 : 1)) });
    expect(sore.sessions.every((s) => s.result === "steady")).toBe(true);
    const flared = trainingResponse({ metrics, checkIns: days(80).map((i) => checkIn(i, 2, [{ label: "Crash today", kind: "yes_no", value: i === 42 }])) });
    expect(flared.sessions.filter((s) => s.result === "up").map((s) => s.date)).toEqual([date(40)]);
  });

  it("uses minutes × effort once most training days have an effort answer", () => {
    // The short runs are the hard ones, so they become the bigger days.
    const effort = (i: number): CheckInSymptom[] => (minutes(i) ? [{ label: "Session effort", kind: "number", unit: "out of 10", value: minutes(i) === 20 ? 9 : 2 }] : []);
    const all = days(80).map((i) => checkIn(i, 2, effort(i)));
    const { basis, middle } = trainingResponse({ metrics, checkIns: all });
    expect(basis).toBe("effort");
    expect(middle).toBe(150);
    expect(trainingResponse({ metrics, checkIns: all.slice(0, 20) }).basis).toBe("minutes");
  });

  it("has something to show in the sample dashboard on every weekday", () => {
    for (let i = 1; i <= 7; i++) {
      const sample = generateSampleMetrics(`2027-02-0${i}`);
      const checkIns = sample.flatMap((m) => (m.checkIn ? [{ date: m.date, checkIn: m.checkIn }] : []));
      const { curves, groups } = trainingResponse({ metrics: sample, checkIns });
      expect(curves[0]?.rise, `2027-02-0${i}`).not.toBeNull();
      expect(groups.length).toBeGreaterThan(1);
    }
  });
});
