import { afterAll, describe, expect, it } from "vitest";
import { METHODS, type AnalysisInput } from "../analyses";
import { percent } from "./measure";
import { makePersonWithFlares, type Person } from "./people";
import { addDays } from "../../trainingResponse";

// The test bench: how often each analysis reports a pattern that isn't there, and how often it
// finds one that is. A new or changed method has to stay inside these limits to ship.
//
// The people are the same on every run, so a failure means the method changed. For steadier
// numbers and a printed table, run `npm run bench:analysis`, which uses more people.

const PEOPLE = Number(process.env.BENCH_PEOPLE ?? 100);
const table: Array<{ analysis: string; people: string; found: string; limit: string }> = [];

const linesUp = (input: AnalysisInput) => {
  const result = METHODS.linesUp.run(input);
  return result.status === "ready" ? result.insights : [];
};
const rises = (input: AnalysisInput) => METHODS.afterTraining.run(input).curves.filter((c) => c.rise);

type Case = { people: string; options: Partial<Person>; min?: number; max?: number };
const check = (analysis: string, cases: Case[], found: (input: AnalysisInput) => boolean) =>
  it.each(cases)(`${analysis}: $people`, ({ people, options, min = 0, max = 100 }) => {
    const share = percent(PEOPLE, options, found);
    table.push({ analysis, people, found: `${share}%`, limit: min ? `at least ${min}%` : `at most ${max}%` });
    expect(share).toBeGreaterThanOrEqual(min);
    expect(share).toBeLessThanOrEqual(max);
  }, 120_000);

afterAll(() => {
  if (process.env.BENCH_PEOPLE) console.table(table);
});

describe("reports nothing when nothing is there", () => {
  const unrelated = { flareMovesReadings: false };
  check("What lines up", [
    { people: "28 days", options: { ...unrelated, days: 28 }, max: 6 },
    { people: "35 days", options: { ...unrelated, days: 35 }, max: 6 },
    { people: "90 days", options: unrelated, max: 6 },
    { people: "90 days, 8 symptoms", options: { ...unrelated, fields: ["A", "B", "C", "D", "E", "F", "G", "H"] }, max: 6 },
    { people: "90 days, frequent flares", options: { ...unrelated, flareChance: 0.08 }, max: 6 },
  ], (input) => linesUp(input).length > 0);
  check("After training", [
    { people: "45 days", options: { days: 45 }, max: 5 },
    { people: "90 days, trains on good days", options: {}, max: 5 },
    { people: "90 days, frequent flares", options: { flareChance: 0.08 }, max: 5 },
  ], (input) => rises(input).length > 0);
});

describe("finds a pattern that is there", () => {
  check("What lines up", [
    { people: "1.5 points on low HRV days", options: { planted: { cause: "low HRV", points: 1.5 } }, min: 85 },
    { people: "1 point on low HRV days", options: { planted: { cause: "low HRV", points: 1 } }, min: 70 },
  ], (input) => linesUp(input).some((i) => i.factor === "hrv" && i.field === "Dizziness"));
  check("What lines up", [
    { people: "1.5 points after short nights", options: { planted: { cause: "short sleep", points: 1.5 } }, min: 60 },
  ], (input) => linesUp(input).some((i) => i.factor === "sleep" && i.field === "Dizziness"));
  check("After training", [
    { people: "2 points the next day", options: { planted: { cause: "training", points: 2 } }, min: 80 },
    { people: "1.5 points the next day", options: { planted: { cause: "training", points: 1.5 } }, min: 60 },
  ], (input) => rises(input).some((c) => c.field === "Dizziness" && c.rise!.day === 1));
  check("After training", [
    { people: "1.5 points two days later", options: { planted: { cause: "training", points: 1.5, daysLater: 2 } }, min: 60 },
  ], (input) => rises(input).some((c) => c.field === "Dizziness" && c.rise!.day === 2));
});

// Flares need a year of days to test, so these use fewer people.
describe("flares", () => {
  const YEAR_PEOPLE = Math.ceil(PEOPLE / 2);
  const flaresOf = (input: AnalysisInput) => {
    const result = METHODS.flares.run(input);
    return result.status === "ready" ? result : null;
  };
  const limit = (people: string, found: number, unit: string, { min = 0, max = Infinity }) => {
    table.push({ analysis: "Flares", people, found: `${Math.round(found * 10) / 10}${unit}`, limit: min ? `at least ${min}${unit}` : `at most ${max}${unit}` });
    expect(found).toBeGreaterThanOrEqual(min);
    expect(found).toBeLessThanOrEqual(max);
  };

  it("finds most real ones, and few that aren't there", () => {
    let real = 0;
    let found = 0;
    let reported = 0;
    let wrong = 0;
    for (let seed = 1; seed <= YEAR_PEOPLE; seed++) {
      const { input, flareDays } = makePersonWithFlares(seed, { days: 365 });
      const covered = new Set<string>();
      for (const { start, days } of flaresOf(input)!.flares) {
        const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
        for (const date of dates) covered.add(date);
        reported++;
        if (!dates.some((date) => flareDays.has(date))) wrong++;
      }
      // Leave out the first month, when there's no usual to compare with yet.
      const settled = addDays("2026-06-01", 30);
      for (const date of flareDays) {
        if (date < settled || flareDays.has(addDays(date, -1))) continue;
        real++;
        for (let day = date; flareDays.has(day); day = addDays(day, 1))
          if (covered.has(day)) {
            found++;
            break;
          }
      }
    }
    limit("real flares found", (100 * found) / real, "%", { min: 50 });
    limit("found, but not a planted flare", (100 * wrong) / reported, "%", { max: 25 });
  }, 120_000);

  const shown = (options: Partial<Person>) =>
    percent(YEAR_PEOPLE, { days: 365, ...options }, (input) => {
      const signs = flaresOf(input)!.earlySigns;
      return signs.status === "tested" && signs.reliable;
    });
  it("doesn't show early signs when nothing comes before a flare", () => {
    limit("early signs, nothing comes before", shown({ flareMovesReadings: false }), "%", { max: 3 });
    limit("early signs, nothing before, frequent flares", shown({ flareMovesReadings: false, flareChance: 0.06 }), "%", { max: 3 });
  }, 120_000);
  it("shows them when heart readings clearly move first", () => {
    limit("early signs, readings move 3 days before", shown({ warning: { days: 3, strength: 2 } }), "%", { min: 40 });
  }, 120_000);
});

// Not a false alarm, because the readings and symptoms do move together. But the flare moves both,
// so this is how often the wording has to carry the difference.
describe("a flare that moves symptoms and readings together", () => {
  check("What lines up", [
    { people: "90 days", options: {}, max: 25 },
    { people: "90 days, frequent flares", options: { flareChance: 0.08 }, max: 75 },
  ], (input) => linesUp(input).length > 0);
});
