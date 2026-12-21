import { describe, expect, it } from "vitest";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";
import { generateSampleMetrics } from "./sampleData";
import { INSIGHT_RULES, symptomInsights, symptomRows, welchT } from "./symptomInsights";

const date = (i: number) => new Date(Date.UTC(2026, 8, 1 + i, 12)).toISOString().slice(0, 10);
const metric = (i: number, minutes: number, sleep: number | null = null): DailyMetrics => ({
  date: date(i),
  source: "apple_health",
  steps: 1,
  moveCalories: 1,
  restMinutes: sleep,
  breatheMinutes: null,
  readinessScore: null,
  activities: minutes ? [{ id: "a", name: "Easy run", durationMinutes: minutes, calories: 1 }] : [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
});
const dizzy = (i: number, value: number): DatedCheckIn => ({
  date: date(i),
  checkIn: { energy: null, soreness: null, symptoms: [{ label: "Dizziness", kind: "score", value }] },
});
const days = (n: number) => Array.from({ length: n }, (_, i) => i);
const ready = (input: Parameters<typeof symptomInsights>[0]) => {
  const result = symptomInsights(input);
  if (result.status !== "ready") throw new Error("Expected enough days.");
  return result.insights;
};

describe("symptomInsights", () => {
  it("waits for enough days of scores", () => {
    expect(symptomInsights({ metrics: [], checkIns: [], vitals: [] })).toEqual({ status: "collecting", days: 0 });
    expect(symptomInsights({ metrics: [], checkIns: days(13).map((i) => dizzy(i, 2)), vitals: [] })).toEqual({ status: "collecting", days: 13 });
  });

  it("finds a symptom that rises the day after training", () => {
    // Train every other day; dizziness is 4 the day after and 2 otherwise.
    const [first] = ready({
      metrics: days(40).map((i) => metric(i, i % 2 ? 0 : 45)),
      checkIns: days(40).map((i) => dizzy(i, i % 2 ? 4 : 2)),
      vitals: [],
    });
    expect(first).toMatchObject({ factor: "training", field: "Dizziness" });
    expect(first.text).toMatch(/^The day after more than \d+ minutes of training, Dizziness went up 2\.0\. After lighter days it went down 2\.0\.$/);
    expect(first.groups[0].days).toBe(20);
  });

  it("doesn't credit training or blame sleep for a flare", () => {
    // A two-week flare: no training, long nights, high dizziness. Nothing changes inside either stretch.
    const flare = (i: number) => i >= 20 && i < 34;
    const wobble = (i: number) => (i * 7) % 3;
    const insights = ready({
      metrics: days(60).map((i) => metric(i, flare(i) ? 0 : 30 + wobble(i), flare(i) ? 560 + wobble(i) : 440 + wobble(i))),
      checkIns: days(60).map((i) => dizzy(i, flare(i) ? 5 : 1)),
      vitals: [],
    });
    expect(insights).toEqual([]);
  });

  it("compares HRV days with the days around them", () => {
    const low = (i: number) => i % 3 === 0;
    const insights = ready({
      metrics: [],
      checkIns: days(60).map((i) => dizzy(i, low(i) ? 4 : 2)),
      // Under half the days are low, so the median sits on the usual value.
      vitals: days(60).map((i) => ({ date: date(i), hrv: low(i) ? 30 : 50, restingHeartRate: null })),
    });
    expect(insights).toHaveLength(1);
    expect(insights[0].factor).toBe("hrv");
    expect(insights[0].text).toMatch(/^On lower HRV days, Dizziness was \d\.\d higher than the days around them\./);
  });

  it("never compares yes/no answers such as meds", () => {
    const insights = ready({
      metrics: [],
      checkIns: days(30).map((i) => ({
        date: date(i),
        checkIn: { energy: 1 + (i % 5), soreness: null, symptoms: [{ label: "Meds taken", kind: "yes_no" as const, value: i % 5 > 2 }] },
      })),
      vitals: [],
    });
    expect(JSON.stringify(insights)).not.toContain("Meds");
  });

  it("ignores rest minutes that aren't a night's sleep", () => {
    const manual = days(40).map((i) => ({ ...metric(i, 0, i % 2 ? 300 : 500), source: "manual" as const }));
    expect(ready({ metrics: manual, checkIns: days(40).map((i) => dizzy(i, i % 2 ? 4 : 2)), vitals: [] })).toEqual([]);
  });

  it("has something to show in the sample dashboard on every weekday", () => {
    for (let i = 1; i <= 7; i++) {
      const metrics = generateSampleMetrics(`2027-02-0${i}`);
      const checkIns = metrics.flatMap((m) => (m.checkIn ? [{ date: m.date, checkIn: m.checkIn }] : []));
      const insights = ready({ metrics, checkIns, vitals: [] });
      expect(insights[0]?.factor, `2027-02-0${i}`).toBe("training");
      expect(insights.length).toBeLessThanOrEqual(INSIGHT_RULES.maxShown);
    }
  });
});

it("welchT handles groups that don't vary", () => {
  expect(welchT([2, 2], [2, 2])).toBe(0);
  expect(welchT([1, 1], [2, 2])).toBe(Infinity);
});

it("symptomRows lines answers up by day and averages the last two weeks", () => {
  const [row] = symptomRows([dizzy(0, 5), ...days(7).map((i) => dizzy(i + 7, 2)), ...[1, 2, 3].map((i) => dizzy(i, 4))], date(13), 14);
  expect(row.field).toBe("Dizziness");
  expect(row.values).toEqual([5, 4, 4, 4, null, null, null, 2, 2, 2, 2, 2, 2, 2]);
  expect(row.week).toBe(2);
  expect(row.previousWeek).toBe(4.25);
});
