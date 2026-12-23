import type { DailyMetrics, DatedCheckIn, DayVitals } from "@/types/metrics";
import type { AnalysisInput } from "../analyses";
import { addDays } from "../../trainingResponse";

// Made-up people for testing the analyses. Each one is built so the right answer is known:
// either nothing drives their symptoms, or one planted cause does. No real records are used.

/** A repeatable stream of random numbers, so every run gives the same people. */
export function randomFrom(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, normal };
}

export type Person = {
  days: number;
  /** Symptoms asked about each day, on top of Energy. */
  fields: string[];
  /** How much of today's level carries into tomorrow, 0 to 1. Real symptoms come in runs of days. */
  carryOver: number;
  /** Chance of a flare starting on any day. A flare lifts every symptom for 4 to 12 days. */
  flareChance: number;
  /** Chance of skipping the check-in. */
  skipped: number;
  /** Trains on a day unless they feel worse than usual. Makes symptoms rise after training by themselves. */
  trainsOnGoodDays: boolean;
  /** Sleeps longer in a flare, with lower HRV and a higher resting heart rate. A shared cause, not an effect. */
  flareMovesReadings: boolean;
  /** Heart readings start to move this many days before symptoms do, `strength` times as far as in a flare. */
  warning: { days: number; strength: number };
  /** Points a planted cause adds to the first symptom. */
  planted: { cause: "none" | "training" | "short sleep" | "low HRV"; points: number; daysLater?: number };
};

export const TYPICAL: Person = {
  days: 90,
  fields: ["Dizziness", "Fatigue", "Pain"],
  carryOver: 0.6,
  flareChance: 0.03,
  skipped: 0.1,
  trainsOnGoodDays: true,
  flareMovesReadings: true,
  warning: { days: 0, strength: 0 },
  planted: { cause: "none", points: 0 },
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const makePerson = (seed: number, options: Partial<Person> = {}): AnalysisInput => makePersonWithFlares(seed, options).input;

/** The same person, with the days that really were in a flare. */
export function makePersonWithFlares(seed: number, options: Partial<Person> = {}): { input: AnalysisInput; flareDays: Set<string> } {
  const p = { ...TYPICAL, ...options };
  const { next, normal } = randomFrom(seed);
  const { cause, points, daysLater = 1 } = p.planted;
  const metrics: DailyMetrics[] = [];
  const checkIns: DatedCheckIn[] = [];
  const vitals: DayVitals[] = [];
  const minutes: number[] = [];
  const spread = Math.sqrt(1 - p.carryOver ** 2);
  const own = p.fields.map(() => normal());
  let shared = normal();
  let sleepDrift = normal();
  let hrvDrift = normal();
  let flareLeft = 0;
  let warningLeft = 0;
  const flareDays = new Set<string>();

  for (let i = 0; i < p.days; i++) {
    const date = addDays("2026-06-01", i);
    if (flareLeft > 0) flareLeft--;
    else if (warningLeft > 0) {
      if (--warningLeft === 0) flareLeft = 4 + Math.floor(next() * 9);
    } else if (next() < p.flareChance) {
      if (p.warning.days) warningLeft = p.warning.days;
      else flareLeft = 4 + Math.floor(next() * 9);
    }
    const flare = flareLeft > 0;
    if (flare) flareDays.add(date);
    const moved = !p.flareMovesReadings ? 0 : flare ? 1 : warningLeft > 0 ? p.warning.strength : 0;
    shared = p.carryOver * shared + spread * normal();
    sleepDrift = 0.4 * sleepDrift + 0.92 * normal();
    hrvDrift = 0.5 * hrvDrift + 0.87 * normal();
    const sleep = 440 + 45 * sleepDrift + (flare && p.flareMovesReadings ? 60 : 0);
    const hrv = 45 + 8 * hrvDrift - 8 * moved;
    const push =
      cause === "training" ? ((minutes[i - daysLater] ?? 0) > 45 ? points : 0)
      : cause === "short sleep" ? (sleep < 440 ? points : 0)
      : cause === "low HRV" ? (hrv < 45 ? points : 0)
      : 0;

    const levels = p.fields.map((_, f) => {
      own[f] = p.carryOver * own[f] + spread * normal();
      return 2.3 + 0.55 * shared + 0.55 * own[f] + (flare ? 1.5 : 0) + (f === 0 ? push : 0);
    });
    const feeling = levels.reduce((sum, v) => sum + v, 0) / levels.length;
    const trains = next() < (p.trainsOnGoodDays ? clamp(0.6 - 0.35 * (feeling - 2.5), 0.05, 0.9) : 0.5);
    minutes.push(trains ? 20 + Math.floor(next() * 50) : 0);

    metrics.push({
      date,
      source: "apple_health",
      steps: 6000,
      moveCalories: 300,
      restMinutes: Math.round(sleep),
      breatheMinutes: null,
      readinessScore: null,
      activities: trains ? [{ id: date, name: "Run", durationMinutes: minutes[i], calories: 200 }] : [],
      stepActivities: [],
      restPeriods: [],
      breathworkSessions: [],
    });
    vitals.push({ date, hrv: Math.round(clamp(hrv, 10, 120)), restingHeartRate: Math.round(60 + 3 * normal() + 5 * moved) });
    if (next() < p.skipped) continue;
    const score = (value: number) => Math.round(clamp(value, 1, 5));
    checkIns.push({
      date,
      checkIn: {
        energy: score(5.6 - feeling + 0.4 * normal()),
        soreness: null,
        symptoms: p.fields.map((label, f) => ({ label, kind: "score" as const, value: score(levels[f]) })),
      },
    });
  }
  return { input: { metrics, checkIns, vitals }, flareDays };
}
