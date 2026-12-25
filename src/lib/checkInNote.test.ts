import { describe, expect, it } from "vitest";
import type { CheckInSymptom, DatedCheckIn } from "@/types/metrics";
import { randomFrom } from "./analysis/bench/people";
import { checkInNote } from "./checkInNote";
import { SYMPTOM_SCORE_LABELS, type CheckInField } from "./checkInValues";
import { brokenRules } from "./research/wording";
import { daysWithReadings } from "./symptomInsights";
import { addDays } from "./trainingResponse";

const TODAY = "2026-12-21";
const field = (label: string, changes: Partial<CheckInField> = {}): CheckInField => ({
  id: label, label, kind: "score", scoreLabels: [...SYMPTOM_SCORE_LABELS], unit: null, goal: null, position: 0, systemKey: null, preset: null, promptMetrics: [], retired: false, ...changes,
});
const FIELDS = [field("Energy", { systemKey: "energy" }), field("Dizziness", { preset: "pots" })];
/** One check-in a day, newest first. */
const energy = (...values: Array<number | null>): DatedCheckIn[] =>
  values.flatMap((value, back) => (value === null ? [] : [{ date: addDays(TODAY, -back), checkIn: { energy: value, soreness: null, symptoms: [] } }]));
const scores = (label: string, ...values: number[]): DatedCheckIn[] =>
  values.map((value, back) => ({ date: addDays(TODAY, -back), checkIn: { energy: null, soreness: null, symptoms: [{ label, kind: "score", value }] } }));
const note = (checkIns: DatedCheckIn[], fields = FIELDS) => checkInNote(checkIns, fields, TODAY, checkIns.length);

describe("the line after a check-in", () => {
  it("is nothing without a check-in that day", () => {
    expect(note(energy(null, 3, 3))).toBeNull();
  });

  it("counts check-ins until there is something to compare, whatever the gaps", () => {
    expect(note(energy(3))).toEqual({ kind: "count", text: "That's your first check-in. Your baseline starts here." });
    expect(note(energy(3, null, null, null, 2))?.text).toBe("That's 2 check-ins so far. Every one adds to your picture.");
  });

  it("thanks someone on a hard day without repeating the numbers", () => {
    const flare: CheckInSymptom = { label: "Flare today", kind: "yes_no", value: true };
    const flared = energy(3, 3, 3);
    flared[0].checkIn.symptoms = [flare];
    for (const day of [note(energy(1)), note(energy(1, 3, 3, 3, 3)), note(scores("Dizziness", 5, 1, 1, 1, 1)), note(flared)]) {
      expect(day?.kind).toBe("hard_day");
      expect(day?.text).not.toMatch(/\d/);
    }
  });

  it("notices a week that was easier than the one before, in the field's own direction", () => {
    expect(note(energy(3, 3, 4, 3, 3, 4, 3, 2, 3, 2, 2, 3, 2, 2))).toEqual({ kind: "easier", text: "Energy has averaged 3.3 over the past 7 days, up from 2.3 the week before." });
    expect(note(scores("Dizziness", 2, 2, 1, 2, 2, 1, 2, 3, 3, 3, 3, 3, 3, 3))?.text).toBe("Dizziness has averaged 1.7 over the past 7 days, down from 3.0 the week before.");
  });

  it("notices a steadier week, but not one that was steadily worse", () => {
    expect(note(energy(3, 3, 3, 3, 3, 3, 3, 1, 5, 1, 5, 1, 5, 3))).toEqual({ kind: "steadier", text: "Energy has been steadier over the past 7 days than the week before." });
    expect(note(energy(2, 2, 2, 2, 2, 2, 2, 1, 5, 1, 5, 1, 5, 3))?.kind).not.toBe("steadier");
  });

  it("notices the best score in two weeks, except for someone pacing around crashes", () => {
    const days = energy(4, 3, 3, 3, 3, 3, 3, 3, 3, 3);
    expect(note(days)).toEqual({ kind: "best", text: "That's your highest Energy score in two weeks." });
    days[3].checkIn.symptoms = [{ label: "Stayed within my limits", kind: "yes_no", value: true }];
    expect(note(days)?.kind).toBe("count");
  });

  it("says when a score is the usual one", () => {
    expect(note(energy(3, 3, 3, 3, 3, 3, 3, 3))).toEqual({ kind: "usual", text: "Energy is about where it usually is for you." });
  });

  it("mentions a better day than usual, and stays quiet about a slightly worse one", () => {
    expect(note(energy(4, 3, 3, 4, 3, 3, 3, 3, 3))).toEqual({ kind: "better", text: "Energy is a bit higher than usual for you today." });
    expect(note(energy(3, 4, 4, 4, 4, 4, 4, 4, 4))?.kind).toBe("count");
  });

  it("never judges a person's own field, because 5 might be the good end", () => {
    const mood = [field("Mood", { scoreLabels: ["Awful", "Low", "OK", "Good", "Great"] })];
    expect(note(scores("Mood", 5, 3, 3, 3, 3, 3, 3, 3), mood)?.kind).toBe("count");
    expect(note(scores("Mood", 5), [field("Mood")])?.kind).toBe("hard_day");
  });

  it("ignores days after the one asked about", () => {
    const later = energy(5, 3);
    expect(checkInNote(later, FIELDS, addDays(TODAY, -1), 2)?.kind).toBe("count");
  });

  it("never breaks the wording rules", () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const { next } = randomFrom(seed);
      const days = Array.from({ length: 1 + (seed % 28) }, (_, back) => ({
        date: addDays(TODAY, -back),
        checkIn: { energy: 1 + Math.floor(next() * 5), soreness: null, symptoms: [{ label: "Dizziness", kind: "score" as const, value: 1 + Math.floor(next() * (back < 7 ? 3 : 5)) }] },
      }));
      const { kind, text } = note(days)!;
      kinds.add(kind);
      expect(brokenRules(text), text).toEqual([]);
    }
    expect([...kinds].sort()).toEqual(["best", "better", "count", "easier", "hard_day", "steadier", "usual"]);
  });
});

it("counts the days that have both a score and a reading", () => {
  const checkIns = energy(3, 3, 3, null, 3);
  const vital = (back: number, hrv: number | null, restingHeartRate: number | null) => ({ date: addDays(TODAY, -back), hrv, restingHeartRate });
  expect(daysWithReadings({ metrics: [], checkIns, vitals: [] })).toBe(0);
  expect(daysWithReadings({ metrics: [], checkIns, vitals: [vital(0, 40, null), vital(1, 41, 60), vital(3, 42, 60), vital(2, null, 61)] })).toBe(2);
});
