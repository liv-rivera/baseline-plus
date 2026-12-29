import { expect, it } from "vitest";
import { type CalendarEntry, CALENDAR_DAYS, type LinkedWorkout, matchCalendar, parseCalendar, seenIn } from "./weekCalendar";
import { WEEK_LIMITS } from "./weekPlan";

const TODAY = "2026-12-29";
const run: CalendarEntry = { event: "a", date: "2026-12-30", activity: "run", name: "Long run", minutes: 60, hard: true };
const row = (entry: CalendarEntry, change: Partial<LinkedWorkout> = {}): LinkedWorkout => ({
  id: `row-${entry.event}`,
  seen: seenIn(entry),
  done: false,
  ...entry,
  ...change,
});
const nothing = { add: [], update: [], remove: [] };

it("adds what's new, leaves what's the same, and removes what's gone", () => {
  expect(matchCalendar([], [run], TODAY)).toEqual({ ...nothing, add: [run] });
  expect(matchCalendar([row(run)], [run], TODAY)).toEqual(nothing);
  expect(matchCalendar([row(run)], [], TODAY)).toEqual({ ...nothing, remove: ["row-a"] });
});

it("never removes a workout that's done or in the past", () => {
  expect(matchCalendar([row(run, { done: true })], [], TODAY)).toEqual(nothing);
  expect(matchCalendar([row(run, { date: "2026-12-28" })], [], TODAY)).toEqual(nothing);
});

it("keeps what the person changed until the calendar entry changes", () => {
  const mine = row(run, { activity: "walk", hard: false, minutes: 20, name: "Stroll" });
  expect(matchCalendar([mine], [run], TODAY)).toEqual(nothing);
  // Moved: the new day and length, and still their kind and effort.
  const moved = { ...run, date: "2027-01-02", minutes: 50 };
  expect(matchCalendar([mine], [moved], TODAY).update).toEqual([
    {
      id: "row-a",
      event: "a",
      seen: seenIn(moved),
      workout: { date: "2027-01-02", activity: "walk", name: "Long run", minutes: 50, hard: false },
    },
  ]);
  // A new title is a different workout.
  const swim = { ...run, name: "Pool swim", activity: "swim" as const, hard: false };
  expect(matchCalendar([mine], [swim], TODAY).update[0].workout).toMatchObject({ activity: "swim", name: "Pool swim" });
});

it("knows an entry again when iOS gives it a new id", () => {
  const mine = row(run, { minutes: 20 });
  const { add, update, remove } = matchCalendar([mine], [{ ...run, event: "z" }], TODAY);
  expect([add, remove]).toEqual([[], []]);
  expect(update).toEqual([
    { id: "row-a", event: "z", seen: seenIn(run), workout: { date: run.date, activity: "run", name: "Long run", minutes: 20, hard: true } },
  ]);
  // Two alike stay two.
  const twice = [run, { ...run, event: "b" }];
  expect(matchCalendar([row(run)], twice, TODAY)).toEqual({ ...nothing, add: [twice[1]] });
});

it("reads what the phone sends, and nothing else", () => {
  expect(parseCalendar({ today: TODAY, workouts: [run] })).toEqual({ today: TODAY, entries: [run] });
  expect(parseCalendar({ today: TODAY, workouts: [] })).toEqual({ today: TODAY, entries: [] });
  const bad = [
    { workouts: [] },
    { today: TODAY },
    { today: TODAY, workouts: [null] },
    { today: TODAY, workouts: [{ ...run, event: "" }] },
    { today: TODAY, workouts: [run, run] },
    { today: TODAY, workouts: [{ ...run, minutes: 0 }] },
    { today: TODAY, workouts: [{ ...run, date: "2026-12-28" }] },
    { today: TODAY, workouts: Array.from({ length: CALENDAR_DAYS * WEEK_LIMITS.perDay + 1 }, (_, n) => ({ ...run, event: `${n}` })) },
  ];
  for (const body of bad) expect(parseCalendar(body)).toHaveProperty("error");
});
