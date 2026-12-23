// Fictional sample records shared by the /demo page and the demo account seed
// (scripts/generate-demo-seed.ts writes database/seed.sql from this file).
// Keep this file free of "@/" imports so Node can run the seed script directly.
import type { Averages, CheckInSymptom, DailyMetrics, DayVitals } from "../types/metrics";
import { OUT_OF_TEN, SALT_FACE_LABELS } from "./checkInValues.ts";

export const SAMPLE_DAYS = 42;

type Sport = "run" | "ride" | "swim" | "yoga" | "strength";

// One training week, Monday first. A rest day sits mid-week.
const weekPlan: Array<Sport | null> = ["run", "yoga", "ride", null, "strength", "run", "swim"];

const sessionNames: Record<Sport, string[]> = {
  run: ["Easy run", "Tempo run", "Long run"],
  ride: ["Zone 2 ride", "Hill ride"],
  swim: ["Pool swim", "Open-water swim"],
  yoga: ["Yoga flow", "Restorative yoga"],
  strength: ["Strength (light)", "Mobility and strength"],
};

const minutesBySport: Record<Sport, number> = { run: 42, ride: 70, swim: 30, yoga: 28, strength: 30 };
const kcalPerMinute: Record<Sport, number> = { run: 10, ride: 8, swim: 8, yoga: 3, strength: 5 };
/** How hard each sport usually feels out of 10, for the Session effort answer. */
const effortBySport: Record<Sport, number> = { run: 7, ride: 7, swim: 5, yoga: 2, strength: 4 };
const stepsPerMinute: Partial<Record<Sport, number>> = { run: 160 };

// Days 20 to 26 of the six weeks are a flare: less training, more rest, low readiness.
const FLARE_START = 20;
const FLARE_END = 26;

const addDays = (date: string, offset: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};

/**
 * Answers for the POTS starter set's fields (src/lib/checkInPresets.ts), in its order.
 * These use their own random sequence so the metrics above stay the same as before.
 */
function potsAnswers(index: number, flare: boolean, hardDay: boolean, afterHardDay: boolean): CheckInSymptom[] {
  let seed = 4_200_000 + index * 7919;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  random();
  const between = (min: number, max: number) => Math.round(min + random() * (max - min));
  // Before and during the flare fluids and salt slip; afterwards they're kept up.
  const slipping = flare || index === FLARE_START - 1;
  const salt = slipping ? between(1, 2) : between(3, 4);
  return [
    { label: "Dizziness", kind: "score", value: flare ? between(3, 5) : afterHardDay ? 4 : between(1, 2) },
    { label: "Brain fog", kind: "score", value: flare ? between(3, 4) : afterHardDay ? 3 : between(1, 2) },
    { label: "Flare today", kind: "yes_no", value: flare },
    { label: "Fluids", kind: "number", value: (slipping ? between(12, 20) : between(20, 32)) / 10, unit: "L" },
    { label: "Salt", kind: "faces", value: salt, description: SALT_FACE_LABELS[salt - 1] },
    { label: "Compression worn", kind: "yes_no", value: flare || hardDay || random() < 0.5 },
    { label: "Meds taken", kind: "yes_no", value: random() < 0.92 },
  ];
}

export const isSampleFlareDay = (index: number) => index >= FLARE_START && index <= FLARE_END;

/**
 * Six weeks of believable records for someone who runs, rides, swims, does yoga
 * and light strength work, with one flare week in the middle. The same end date
 * always produces the same records.
 */
export function generateSampleMetrics(endDate: string, days = SAMPLE_DAYS): DailyMetrics[] {
  let seed = 20261127;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (min: number, max: number) => Math.round(min + random() * (max - min));
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];

  return Array.from({ length: days }, (_, index) => {
    const date = addDays(endDate, index - (days - 1));
    const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
    const flare = isSampleFlareDay(index);
    const planned = weekPlan[weekday];
    const id = (kind: string, n: number) => `sample-${date}-${kind}-${n}`;

    const sessions: Array<{ sport: Sport; minutes: number }> = [];
    if (flare) {
      if (index % 2 === 0) sessions.push({ sport: "yoga", minutes: between(15, 25) });
    } else if (planned) {
      const recovering = index > FLARE_END && index <= FLARE_END + 4;
      const scale = recovering ? 0.75 : 0.85 + random() * 0.35;
      sessions.push({ sport: planned, minutes: Math.round(minutesBySport[planned] * scale) });
    }

    const walkingSteps = flare ? between(2400, 4200) : between(4800, 7600);
    const activities = sessions.map((session, n) => ({
      id: id("move", n),
      name: pick(sessionNames[session.sport]),
      durationMinutes: session.minutes,
      calories: Math.round(session.minutes * kcalPerMinute[session.sport] * (0.9 + random() * 0.2)),
    }));
    const walkMinutes = Math.round(walkingSteps / 105);
    activities.push({ id: id("move", 9), name: "Everyday walking", durationMinutes: walkMinutes, calories: Math.round(walkMinutes * 3.4) });

    const stepActivities = [
      ...sessions.flatMap((session, n) => {
        const rate = stepsPerMinute[session.sport];
        return rate ? [{ id: id("steps", n), name: activities[n].name, durationMinutes: session.minutes, steps: session.minutes * rate }] : [];
      }),
      { id: id("steps", 9), name: "Everyday walking", durationMinutes: walkMinutes, steps: walkingSteps },
    ];

    const sleep = flare ? between(500, 590) : between(410, 500);
    const restPeriods = [{ id: id("rest", 0), name: "Overnight sleep", durationMinutes: sleep }];
    if (flare || random() < 0.2) restPeriods.push({ id: id("rest", 1), name: "Afternoon rest", durationMinutes: between(25, 60) });

    const breathworkSessions = random() < (flare ? 0.9 : 0.55)
      ? [{ id: id("breathe", 0), name: pick(["Box breathing", "Guided breathing", "Slow exhale"]), durationMinutes: between(5, 12) }]
      : [];

    const isHard = (sport: Sport | null) => sport === "ride" || sport === "run";
    const hardDay = isHard(planned);
    // Symptoms tend to follow a hard session the next day, not on the day itself.
    const afterHardDay = isHard(weekPlan[(weekday + 6) % 7]);
    const readinessScore = flare
      ? between(34, 52)
      : index > FLARE_END && index <= FLARE_END + 3
        ? between(55, 68)
        : between(66, 88) - (hardDay ? 4 : 0);

    // Check-ins are skipped on some ordinary days, as real people do.
    const checkIn = flare || random() < 0.9
      ? {
          energy: flare ? between(1, 2) : between(3, 5),
          soreness: flare ? between(3, 5) : hardDay ? between(2, 3) : between(1, 2),
          symptoms: [
            ...potsAnswers(index, flare, hardDay, afterHardDay),
            ...sessions.map((s) => ({ label: "Session effort", kind: "number" as const, value: effortBySport[s.sport] + (index % 3 === 0 ? 1 : 0), unit: OUT_OF_TEN })),
          ],
        }
      : undefined;

    return {
      date,
      source: "demo" as const,
      steps: stepActivities.reduce((sum, a) => sum + a.steps, 0),
      moveCalories: activities.reduce((sum, a) => sum + a.calories, 0),
      restMinutes: restPeriods.reduce((sum, r) => sum + r.durationMinutes, 0),
      breatheMinutes: breathworkSessions.reduce((sum, b) => sum + b.durationMinutes, 0),
      readinessScore,
      ...(checkIn && { checkIn }),
      activities,
      stepActivities,
      restPeriods,
      breathworkSessions,
    };
  });
}

/**
 * Made-up overnight HRV and resting heart rate for the sample days. HRV is planted to follow the
 * day's energy, so /demo and the demo account have a pattern for "What lines up" to find. Resting heart rate only
 * changes in the flare. Like potsAnswers, it has its own random sequence.
 */
export function sampleVitals(rows: DailyMetrics[]): DayVitals[] {
  let seed = 7_100_003;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const around = (middle: number, spread: number) => Math.round(middle + (random() * 2 - 1) * spread);
  return rows.map(({ date, checkIn }, index) => {
    const flare = isSampleFlareDay(index);
    const energy = checkIn?.energy ?? 4;
    return { date, hrv: around(50 + (energy - 4) * 5, 3), restingHeartRate: around(flare ? 66 : 59, 2) };
  });
}

/** Whole-history averages, matching what the metrics API returns for an account. */
export function averageMetrics(rows: DailyMetrics[]): Averages {
  const average = (key: keyof Averages) => {
    const values = rows.map((row) => row[key]).filter((value): value is number => typeof value === "number");
    return values.length ? Math.floor(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
  };
  return { steps: average("steps"), moveCalories: average("moveCalories"), restMinutes: average("restMinutes"), breatheMinutes: average("breatheMinutes") };
}
