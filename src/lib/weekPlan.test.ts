import { describe, expect, it } from "vitest";
import { parseChanges, parseWorkout, WEEK_LIMITS } from "./weekPlan";

const workout = { date: "2026-12-30", activity: "run", name: " Easy run ", minutes: 45, hard: false };
const id = "0b9c7a52-6a1e-4c53-9a1f-2f1d6f1f0a11";

describe("the weekly plan", () => {
  it("tidies a workout", () => {
    expect(parseWorkout(workout)).toEqual({ workout: { ...workout, name: "Easy run" } });
  });

  it.each([
    ["a day that doesn't exist", { date: "2027-02-30" }],
    ["an activity it doesn't know", { activity: "surf" }],
    ["a long name", { name: "x".repeat(WEEK_LIMITS.name + 1) }],
    ["no length", { minutes: 0 }],
    ["part of a minute", { minutes: 30.5 }],
    ["a length as text", { minutes: "45" }],
    ["a missing hard", { hard: undefined }],
  ])("refuses %s", (_, change) => {
    expect(parseWorkout({ ...workout, ...change })).toHaveProperty("error");
  });

  it("reads changes, and keeps null apart from left out", () => {
    const changes = [
      { id, lighter: { title: "Rest", minutes: 0 }, done: false },
      { id: id.replace("0b", "1b"), lighter: null },
    ];
    expect(parseChanges({ changes })).toEqual({ changes });
  });

  it.each([
    ["nothing", undefined],
    ["an empty list", []],
    ["a change that says nothing", [{ id }]],
    ["an id that isn't one", [{ id: "x", done: true }]],
    ["the same workout twice", [{ id, done: true }, { id, done: false }]],
    ["a lighter version without a title", [{ id, lighter: { title: " ", minutes: 5 } }]],
    ["less than no minutes", [{ id, lighter: { title: "Rest", minutes: -5 } }]],
    ["lighter as text", [{ id, lighter: "Rest" }]],
    ["null", [null]],
  ])("refuses %s", (_, changes) => {
    expect(parseChanges({ changes })).toHaveProperty("error");
  });
});
