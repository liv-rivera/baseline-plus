import "server-only";
import { getDatabasePool } from "./database";
import { DAYS_SENT, isId, type PlannedWorkout, WEEK_LIMITS, type WorkoutChange, type WorkoutDetails } from "./weekPlan";

export async function listWorkouts(owner: string, from: string): Promise<PlannedWorkout[]> {
  const { rows } = await getDatabasePool().query<PlannedWorkout>(
    `SELECT id, workout_date::text AS date, activity, name, minutes, hard, done, calendar_event IS NOT NULL AS calendar,
       CASE WHEN lighter_title IS NOT NULL
         THEN jsonb_build_object('title', lighter_title, 'minutes', lighter_minutes) END AS lighter
     FROM planned_workouts WHERE user_id = $1 AND workout_date >= $2::date AND workout_date < $2::date + $3::int AND NOT hidden
     ORDER BY workout_date, created_at, id`,
    [owner, from, DAYS_SENT],
  );
  return rows;
}

const values = ({ date, activity, name, minutes, hard }: WorkoutDetails) => [date, activity, name, minutes, hard];

/** False when the day is full. */
export async function addWorkout(owner: string, workout: WorkoutDetails): Promise<boolean> {
  const { rowCount } = await getDatabasePool().query(
    `INSERT INTO planned_workouts (user_id, workout_date, activity, name, minutes, hard)
     SELECT $1, $2::date, $3, $4, $5, $6
     WHERE (SELECT count(*) FROM planned_workouts WHERE user_id = $1 AND workout_date = $2::date AND NOT hidden) < $7`,
    [owner, ...values(workout), WEEK_LIMITS.perDay],
  );
  return rowCount === 1;
}

/** For an update that sets the activity from $4 and the minutes from $6. */
export const KEEP_LIGHTER = `lighter_title = CASE WHEN activity = $4 AND lighter_minutes <= $6 THEN lighter_title END,
       lighter_minutes = CASE WHEN activity = $4 AND lighter_minutes <= $6 THEN lighter_minutes END`;

/** A lighter version is kept only while it still fits: the same activity, and no longer than the new length. */
export async function updateWorkout(owner: string, id: string, workout: WorkoutDetails): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await getDatabasePool().query(
    `UPDATE planned_workouts SET workout_date = $3, activity = $4, name = $5, minutes = $6, hard = $7,
       ${KEEP_LIGHTER}, updated_at = now()
     WHERE user_id = $1 AND id = $2 AND NOT hidden`,
    [owner, id, ...values(workout)],
  );
  return rowCount === 1;
}

/** One from a calendar is hidden instead, or the next sync would bring it back. */
export async function deleteWorkout(owner: string, id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const hidden = await getDatabasePool().query(
    "UPDATE planned_workouts SET hidden = true, updated_at = now() WHERE user_id = $1 AND id = $2 AND calendar_event IS NOT NULL",
    [owner, id],
  );
  if (hidden.rowCount) return true;
  const { rowCount } = await getDatabasePool().query("DELETE FROM planned_workouts WHERE user_id = $1 AND id = $2", [
    owner,
    id,
  ]);
  return rowCount === 1;
}

/** All of them or none. False when a workout is gone, or a change would make one longer. */
export async function changeWorkouts(owner: string, changes: WorkoutChange[]): Promise<boolean> {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    for (const { id, lighter, done } of changes) {
      const { rowCount } = await client.query(
        `UPDATE planned_workouts SET done = COALESCE($3::boolean, done),
           lighter_title = CASE WHEN $4::boolean THEN $5::text ELSE lighter_title END,
           lighter_minutes = CASE WHEN $4::boolean THEN $6::smallint ELSE lighter_minutes END,
           updated_at = now()
         WHERE user_id = $1 AND id = $2 AND NOT hidden AND ($6::smallint IS NULL OR $6::smallint <= minutes)`,
        [owner, id, done ?? null, lighter !== undefined, lighter?.title ?? null, lighter?.minutes ?? null],
      );
      if (rowCount !== 1) {
        await client.query("ROLLBACK");
        return false;
      }
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Copies the seven days before `to` onto the seven from it, as first planned. The calendar brings its own. Nothing happens if those have workouts. */
export async function copyWeekBefore(owner: string, to: string): Promise<boolean> {
  const { rowCount } = await getDatabasePool().query(
    `INSERT INTO planned_workouts (user_id, workout_date, activity, name, minutes, hard, created_at)
     SELECT user_id, workout_date + 7, activity, name, minutes, hard, now() + row_number() OVER (ORDER BY created_at, id) * interval '1 microsecond'
     FROM planned_workouts
     WHERE user_id = $1 AND workout_date >= $2::date - 7 AND workout_date < $2::date AND calendar_event IS NULL
       AND NOT EXISTS (SELECT 1 FROM planned_workouts
         WHERE user_id = $1 AND workout_date >= $2::date AND workout_date < $2::date + 7 AND NOT hidden)`,
    [owner, to],
  );
  return (rowCount ?? 0) > 0;
}
