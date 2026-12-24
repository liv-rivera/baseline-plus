import { expect, it } from "vitest";
import { sameEffort } from "./sameEffort";
import { addDays } from "./trainingResponse";
import type { DatedCheckIn, ImportedWorkout } from "@/types/metrics";

const day = (i: number) => addDays("2026-06-01", i);
// Two hundred days, with a marked five-day flare every fifty.
const inFlare = (i: number) => i % 50 >= 30 && i % 50 < 35;
const checkIns: DatedCheckIn[] = Array.from({ length: 200 }, (_, i) => ({
  date: day(i),
  checkIn: { energy: 3, soreness: null, symptoms: [{ label: "Flare today", kind: "yes_no", value: inFlare(i) }] },
}));
const run = (i: number, change: Partial<ImportedWorkout> = {}): ImportedWorkout => ({
  date: day(i),
  startedAt: `${day(i)}T17:00:00.000Z`,
  name: "Run",
  minutes: 40,
  distanceMeters: 6000,
  averageHeartRate: 150 + (i % 3) + (inFlare(i) ? 10 : 0),
  ...change,
});
const everyOther = (change: (i: number) => Partial<ImportedWorkout> = () => ({})) => Array.from({ length: 100 }, (_, i) => run(i * 2, change(i * 2)));
const compare = (workouts: ImportedWorkout[], answers = checkIns) => sameEffort({ metrics: [], vitals: [], checkIns: answers, workouts });

it("finds a higher heart rate at the same pace", () => {
  const { groups } = compare(everyOther());
  expect(groups).toHaveLength(1);
  expect(groups[0]).toMatchObject({ label: "Runs", clear: true, flares: 4 });
  expect(groups[0].gap).toBeCloseTo(10, 0);
  expect(groups[0].text).toBe("At a similar pace, your average heart rate on a run was about 10 bpm higher in a flare than on other days.");
  const dates = groups[0].workouts.map((w) => w.date);
  expect(dates).toEqual([...dates].sort().reverse());
  expect(JSON.parse(JSON.stringify(groups))).toEqual(groups);
});

it("says when there's no clear difference", () => {
  const same = compare(everyOther((i) => ({ averageHeartRate: 150 + (i % 3) }))).groups[0];
  expect(same).toMatchObject({ clear: false });
  expect(same.text).toContain("about the same in a flare as on other days");
  const small = compare(everyOther((i) => ({ averageHeartRate: 150 + (inFlare(i) ? 2 : 0) }))).groups[0];
  expect(small).toMatchObject({ clear: false });
  expect(small.text).toContain("no clear difference in heart rate. It averaged 2 bpm higher");
});

it("only compares workouts of the same kind, pace and length", () => {
  // Slower, much shorter, or a different sport in every flare: nothing is alike.
  expect(compare(everyOther((i) => (inFlare(i) ? { distanceMeters: 5000 } : {}))).groups).toEqual([]);
  expect(compare(everyOther((i) => (inFlare(i) ? { distanceMeters: 2250, minutes: 15 } : {}))).groups).toEqual([]);
  expect(compare(everyOther((i) => (inFlare(i) ? { name: "Ride" } : {}))).groups).toEqual([]);
});

it("leaves out workouts it can't place", () => {
  expect(compare(everyOther(() => ({ averageHeartRate: undefined }))).groups).toEqual([]);
  expect(compare(everyOther(() => ({ distanceMeters: undefined }))).groups).toEqual([]);
  // 60 km/h isn't a run, and yoga has no pace.
  expect(compare(everyOther(() => ({ distanceMeters: 40_000 }))).groups).toEqual([]);
  expect(compare(everyOther(() => ({ name: "Yoga" }))).groups).toEqual([]);
});

it("doesn't count the days just after a flare, or days without a check-in, as ordinary days", () => {
  const similarOn = (workouts: ImportedWorkout[], answers = checkIns) => compare(workouts, answers).groups[0].workouts.reduce((sum, w) => sum + w.similar, 0);
  const settling = (i: number) => i % 50 >= 35 && i % 50 < 38;
  const all = everyOther();
  expect(similarOn(all)).toBe(similarOn(all.filter((_, n) => !settling(n * 2))));
  const skipped = checkIns.filter((_, i) => i % 50 !== 10);
  expect(similarOn(all, skipped)).toBeLessThan(similarOn(all));
});

it("has nothing to say without check-ins, workouts or flares", () => {
  expect(compare([])).toEqual({ groups: [] });
  expect(compare(everyOther(), [])).toEqual({ groups: [] });
  const calm = checkIns.map((c) => ({ ...c, checkIn: { ...c.checkIn, symptoms: [] } }));
  expect(compare(everyOther(), calm)).toEqual({ groups: [] });
});
