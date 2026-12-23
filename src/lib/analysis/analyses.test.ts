import { expect, it } from "vitest";
import { generateSampleMetrics } from "../sampleData";
import { recentDays, runAnalyses, type AnalysisInput } from "./analyses";

// A year of records whose newest check-in falls a few days before the newest totals.
const year = (seed = 7, length = 365): AnalysisInput => {
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const day = (i: number) => new Date(Date.UTC(2025, 0, 1 + i, 12)).toISOString().slice(0, 10);
  const template = generateSampleMetrics("2026-12-31")[0];
  let level = 2;
  const metrics = Array.from({ length }, (_, i) => ({
    ...template,
    date: day(i),
    source: "apple_health" as const,
    restMinutes: 380 + Math.floor(random() * 140),
    activities: random() < 0.6 ? [{ id: String(i), name: "Run", durationMinutes: 20 + Math.floor(random() * 60), calories: 200 }] : [],
  }));
  const checkIns = metrics.slice(0, length - 4).map((m, i) => {
    const big = (metrics[i - 1]?.activities[0]?.durationMinutes ?? 0) > 50;
    level = Math.min(5, Math.max(1, Math.round((big ? 4 : 2) + (random() - 0.5) * 1.4)));
    return { date: m.date, checkIn: { energy: 6 - level, soreness: 2, symptoms: [{ label: "Pain", kind: "score" as const, value: level }] } };
  });
  const vitals = metrics.map((m) => ({ date: m.date, hrv: 30 + random() * 40, restingHeartRate: 55 + random() * 15 }));
  return { metrics, checkIns, vitals };
};

it("gives the same answers from the recent days as from the whole history", () => {
  let rises = 0;
  for (const seed of [7, 19, 101]) {
    const all = year(seed, 600);
    const recent = recentDays(all);
    expect(recent.metrics.length).toBeLessThan(420);
    const answers = runAnalyses(recent);
    expect(answers).toEqual(runAnalyses(all));
    expect(answers.afterTraining.curves.length).toBeGreaterThan(0);
    rises += answers.afterTraining.curves.filter((c) => c.rise).length;
  }
  expect(rises).toBeGreaterThan(0);
});

it("survives being saved as JSON", () => {
  const input = year();
  // Scores that never vary within a group used to give an infinite strength.
  const answers = runAnalyses({ ...input, checkIns: input.checkIns.map((c, i) => ({ ...c, checkIn: { ...c.checkIn, energy: (input.metrics[i].restMinutes ?? 0) < 450 ? 1 : 5 } })) });
  expect(answers.linesUp).toMatchObject({ status: "ready" });
  expect(JSON.parse(JSON.stringify(answers))).toEqual(answers);
});

it("has nothing to read without check-ins", () => {
  expect(recentDays({ ...year(), checkIns: [] })).toEqual({ metrics: [], checkIns: [], vitals: [] });
});
