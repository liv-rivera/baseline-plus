import { sportOf } from "./dashboardStats";
import type { DailyMetrics, DatedCheckIn, ImportedSymptom, ImportedWorkout } from "@/types/metrics";

/**
 * Adds symptoms logged in Apple Health to each day's check-in for the dashboard. The person's
 * own answer to a field with the same name always wins. A symptom logged without a severity
 * shows as "yes", because guessing a number would skew the averages.
 */
export function mergeSymptoms(checkIns: DatedCheckIn[], symptoms: ImportedSymptom[]): DatedCheckIn[] {
  if (!symptoms.length) return checkIns;
  const byDate = new Map(checkIns.map((c) => [c.date, c]));
  for (const { date, symptom, severity } of symptoms) {
    const day = byDate.get(date) ?? { date, checkIn: { energy: null, soreness: null, symptoms: [] } };
    const own = day.checkIn.symptoms ?? [];
    if (own.some((s) => s.label.toLowerCase() === symptom.toLowerCase())) continue;
    byDate.set(date, {
      date,
      checkIn: {
        ...day.checkIn,
        symptoms: [
          ...own,
          severity === null
            ? { label: symptom, kind: "yes_no", value: true }
            : { label: symptom, kind: "score", value: severity },
        ],
      },
    });
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Adds imported workouts to the days the charts read. Days that already have a sport session
 * (from Strava, say) are left alone, so the same workout isn't counted twice.
 */
export function mergeWorkouts(rows: DailyMetrics[], workouts: ImportedWorkout[]): DailyMetrics[] {
  if (!workouts.length) return rows;
  const byDate = new Map<string, ImportedWorkout[]>();
  for (const workout of workouts) byDate.set(workout.date, [...(byDate.get(workout.date) ?? []), workout]);
  return rows.map((row) => {
    const added = byDate.get(row.date);
    if (!added || row.activities.some((a) => sportOf(a.name))) return row;
    return {
      ...row,
      activities: [
        ...row.activities,
        ...added.map((w) => ({ id: w.startedAt, name: w.name, durationMinutes: w.minutes, calories: 0 })),
      ],
    };
  });
}
