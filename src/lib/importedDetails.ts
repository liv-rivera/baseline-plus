import "server-only";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { getDatabasePool } from "./database";
import type { ImportedSymptom, ImportedWorkout } from "@/types/metrics";

// Symptoms and workouts from an Apple Health export (migration 015). They sit beside the
// check-ins and daily totals and never change them. Importing the same day again updates it.

export async function saveImportedSymptoms(owner: string, symptoms: ImportedSymptom[]) {
  if (!symptoms.length) return 0;
  const { rowCount } = await getDatabasePool().query(
    `INSERT INTO imported_symptoms (user_id, local_date, symptom, severity, source)
     SELECT $1, local_date, symptom, severity, 'apple_health'
       FROM unnest($2::date[], $3::text[], $4::smallint[]) AS r(local_date, symptom, severity)
     ON CONFLICT (user_id, local_date, symptom)
     DO UPDATE SET severity = EXCLUDED.severity, source = EXCLUDED.source, imported_at = now()`,
    [owner, symptoms.map((s) => s.date), symptoms.map((s) => s.symptom), symptoms.map((s) => s.severity)],
  );
  return rowCount ?? 0;
}

export async function saveImportedWorkouts(
  owner: string,
  workouts: ImportedWorkout[],
  db: Pick<PoolClient, "query"> = getDatabasePool(),
) {
  if (!workouts.length) return 0;
  const { rowCount } = await db.query(
    `INSERT INTO activities (id, user_id, activity_type, started_at, local_date, duration_seconds,
                             distance_meters, average_heart_rate_bpm, import_source)
     SELECT id, $1, name, started_at, local_date, minutes * 60, distance, heart_rate, 'apple_health'
       FROM unnest($2::uuid[], $3::text[], $4::timestamptz[], $5::date[], $6::integer[], $7::numeric[], $8::numeric[])
            AS r(id, name, started_at, local_date, minutes, distance, heart_rate)
     ON CONFLICT (user_id, import_source, started_at, activity_type) WHERE import_source IS NOT NULL
     DO UPDATE SET duration_seconds = EXCLUDED.duration_seconds, local_date = EXCLUDED.local_date,
                   -- A copy without them (an older app, say) doesn't clear what's saved.
                   distance_meters = COALESCE(EXCLUDED.distance_meters, activities.distance_meters),
                   average_heart_rate_bpm = COALESCE(EXCLUDED.average_heart_rate_bpm, activities.average_heart_rate_bpm),
                   updated_at = now()`,
    [
      owner,
      workouts.map(() => randomUUID()),
      workouts.map((w) => w.name),
      workouts.map((w) => w.startedAt),
      workouts.map((w) => w.date),
      workouts.map((w) => w.minutes),
      workouts.map((w) => w.distanceMeters ?? null),
      workouts.map((w) => w.averageHeartRate ?? null),
    ],
  );
  return rowCount ?? 0;
}

/** The last year of imported symptoms and workouts, oldest first. */
export async function readImportedDetails(owner: string): Promise<{ symptoms: ImportedSymptom[]; workouts: ImportedWorkout[] }> {
  const db = getDatabasePool();
  const [symptoms, workouts] = await Promise.all([
    db.query<ImportedSymptom>(
      `SELECT local_date::text AS date, symptom, severity FROM imported_symptoms
        WHERE user_id = $1 AND local_date > CURRENT_DATE - 366 ORDER BY local_date, symptom`,
      [owner],
    ),
    db.query<{ date: string; started_at: Date; name: string; minutes: number; distance: number | null; heart_rate: number | null }>(
      `SELECT local_date::text AS date, started_at, activity_type AS name, round(duration_seconds / 60.0)::int AS minutes,
              distance_meters::float8 AS distance, average_heart_rate_bpm::float8 AS heart_rate
         FROM activities WHERE user_id = $1 AND import_source IS NOT NULL AND local_date > CURRENT_DATE - 366
        ORDER BY started_at`,
      [owner],
    ),
  ]);
  return {
    symptoms: symptoms.rows,
    workouts: workouts.rows.map(({ started_at, distance, heart_rate, ...w }) => ({
      ...w,
      startedAt: started_at.toISOString(),
      ...(distance !== null && { distanceMeters: distance }),
      ...(heart_rate !== null && { averageHeartRate: heart_rate }),
    })),
  };
}

/** One day's symptoms from Apple Health, for the journal. */
export async function readImportedSymptoms(owner: string, date: string) {
  const { rows } = await getDatabasePool().query<Pick<ImportedSymptom, "symptom" | "severity">>(
    "SELECT symptom, severity FROM imported_symptoms WHERE user_id = $1 AND local_date = $2 ORDER BY symptom",
    [owner, date],
  );
  return rows;
}
