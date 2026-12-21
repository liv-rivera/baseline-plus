import { expect, it } from "vitest";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";
import { mergeSymptoms, mergeWorkouts } from "./mergeImported";

const checkIn = (date: string, label: string, value: number): DatedCheckIn => ({
  date,
  checkIn: { energy: 3, soreness: null, symptoms: [{ label, kind: "score", value }] },
});

it("adds imported symptoms but keeps the person's own answer", () => {
  const merged = mergeSymptoms(
    [checkIn("2026-11-02", "dizziness", 2)],
    [
      { date: "2026-11-02", symptom: "Dizziness", severity: 5 },
      { date: "2026-11-02", symptom: "Nausea", severity: 3 },
      { date: "2026-11-03", symptom: "Fatigue", severity: null },
    ],
  );
  expect(merged.map((c) => c.date)).toEqual(["2026-11-03", "2026-11-02"]);
  expect(merged[1].checkIn.symptoms).toEqual([
    { label: "dizziness", kind: "score", value: 2 },
    { label: "Nausea", kind: "score", value: 3 },
  ]);
  // No severity in the export, so no number is made up.
  expect(merged[0].checkIn.symptoms).toEqual([{ label: "Fatigue", kind: "yes_no", value: true }]);
});

it("adds workouts only to days without a sport session already", () => {
  const row = (date: string, names: string[]) =>
    ({ date, activities: names.map((name) => ({ id: name, name, durationMinutes: 30, calories: 200 })) }) as DailyMetrics;
  const workout = (date: string) => ({ date, startedAt: `${date}T17:00:00.000Z`, name: "Run", minutes: 40 });
  const merged = mergeWorkouts(
    [row("2026-11-02", ["Ride"]), row("2026-11-03", []), row("2026-11-04", [])],
    [workout("2026-11-02"), workout("2026-11-03")],
  );
  expect(merged.map((r) => r.activities.map((a) => a.name))).toEqual([["Ride"], ["Run"], []]);
});
