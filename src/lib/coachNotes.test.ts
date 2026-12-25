import { expect, it } from "vitest";
import { conditionNames, NO_NOTES, parseCoachNotes, recentFlares } from "./coachNotes";
import type { Flare, FlareResult } from "./flares";

const notes = { on: true, affects: " Dizzy when I stand ", limits: "", helps: "Salt", include: ["flares", "name", "name"] };

it("starts off, with nothing added from records", () => {
  expect(NO_NOTES.on).toBe(false);
  expect(NO_NOTES.include).toEqual([]);
});

it("trims the text and keeps each addition once", () => {
  expect(parseCoachNotes(notes)).toEqual({
    notes: { on: true, affects: "Dizzy when I stand", limits: "", helps: "Salt", include: ["name", "flares"] },
  });
});

it.each([
  [{ ...notes, on: "yes" }],
  [{ ...notes, helps: undefined }],
  [{ ...notes, include: ["heart_rate"] }],
  [{ ...notes, limits: "a".repeat(401) }],
])("refuses notes that are incomplete, too long or add something unknown", (body) => {
  expect(parseCoachNotes(body)).toHaveProperty("error");
});

it("names conditions the way About you does", () => {
  expect(conditionNames({ conditions: ["pots"], otherConditions: "Raynaud's" })).toEqual(["POTS", "Raynaud's"]);
  expect(conditionNames({ conditions: [], otherConditions: "" })).toEqual([]);
});

it("keeps flares from the last six months and leaves training out", () => {
  const flare = (start: string, end: string): Flare => ({
    start, end, days: 4, ongoing: false, marked: true, fields: ["Dizziness"], trainedDays: 2,
  });
  const result = { status: "ready", flares: [flare("2026-12-01", "2026-12-04"), flare("2026-03-01", "2026-03-04")] } as FlareResult;
  const recent = recentFlares(result, "2026-12-25");
  expect(recent.map((f) => f.start)).toEqual(["2026-12-01"]);
  expect(recent[0]).not.toHaveProperty("trainedDays");
  expect(recentFlares({ status: "collecting", days: 3 }, "2026-12-25")).toEqual([]);
});
