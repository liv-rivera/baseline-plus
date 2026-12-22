import { describe, expect, it } from "vitest";
import type { CheckInSymptom, DailyMetrics, DatedCheckIn } from "@/types/metrics";
import { dayHeadline, raisedSymptoms, tracksCrashes } from "./symptomStatus";

const date = (i: number) => new Date(Date.UTC(2026, 10, 1 + i, 12)).toISOString().slice(0, 10);
const row = (i: number, minutes = 0): DailyMetrics => ({
  date: date(i),
  steps: null,
  moveCalories: null,
  restMinutes: null,
  breatheMinutes: null,
  readinessScore: 80,
  activities: minutes ? [{ id: "a", name: "Long run", durationMinutes: minutes, calories: 0 }] : [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
});
const day = (i: number, energy: number, dizziness: number, extra: CheckInSymptom[] = []): DatedCheckIn => ({
  date: date(i),
  checkIn: { energy, soreness: null, symptoms: [{ label: "Dizziness", kind: "score", value: dizziness }, ...extra] },
});
const usual = Array.from({ length: 10 }, (_, i) => day(i, 4, 2));
const rows = Array.from({ length: 11 }, (_, i) => row(i, i === 9 ? 60 : i % 3 === 0 ? 20 : 0));

it("compares a day's scores with the person's own usual", () => {
  expect(raisedSymptoms([...usual, day(10, 4, 2)], date(10))).toEqual([]);
  expect(raisedSymptoms([...usual, day(10, 4, 3)], date(10))).toEqual([]);
  expect(raisedSymptoms([...usual, day(10, 2, 4)], date(10)).map((r) => r.field)).toEqual(["Energy", "Dizziness"]);
  // Someone who is always at 4 isn't told so every day, but a 5 always counts.
  const high = Array.from({ length: 10 }, (_, i) => day(i, 4, 4));
  expect(raisedSymptoms([...high, day(10, 4, 4)], date(10))).toEqual([]);
  expect(raisedSymptoms([day(10, 4, 5)], date(10))).toEqual([{ field: "Dizziness", value: 5, usual: null }]);
});

describe("dayHeadline", () => {
  it("keeps the readiness headline on an ordinary day", () => {
    expect(dayHeadline(rows, rows[10], [...usual, day(10, 4, 2)]).headline).toBe("Ready to train");
  });

  it("puts symptoms ahead of a high score", () => {
    expect(dayHeadline(rows, rows[10], [...usual, day(10, 4, 4)])).toMatchObject({
      tone: "low",
      headline: "Symptoms are up",
      detail: "Dizziness was 4 out of 5, and it's usually 2. That says more than a readiness score of 80.",
    });
    const flare: CheckInSymptom = { label: "Flare today", kind: "yes_no", value: true };
    expect(dayHeadline(rows, rows[10], [...usual, day(10, 4, 2, [flare])])).toMatchObject({ headline: "Go by your symptoms", detail: expect.stringContaining("You answered yes to “Flare today”.") });
  });

  it("uses a check-in newer than the last import, and ignores an older one", () => {
    expect(dayHeadline(rows.slice(0, 9), rows[8], [...usual, day(10, 4, 5)]).detail).toContain("Dizziness was 5 out of 5 on Wednesday");
    expect(dayHeadline(rows, rows[10], [...usual, day(9, 4, 5)]).headline).toBe("Ready to train");
  });

  it("never says ready to train to someone who tracks crashes", () => {
    const limits: CheckInSymptom = { label: "Stayed within my limits", kind: "yes_no", value: true };
    const checkIns = [...usual, day(10, 4, 2, [limits])];
    expect(tracksCrashes(checkIns, date(10))).toBe(true);
    const band = dayHeadline(rows, rows[10], checkIns);
    expect(band.headline).toBe("Readiness is good");
    expect(band.detail).toMatch(/Your energy limits still come first\. Symptoms from Tuesday’s session can still show up\.$/);
  });
});
