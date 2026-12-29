import "server-only";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "./database";
import { type CalendarEntry, type LinkedWorkout, matchCalendar, seenIn } from "./weekCalendar";
import { KEEP_LIGHTER } from "./weekPlanRepository";

export async function connectCalendar(owner: string) {
  await getDatabasePool().query(
    `INSERT INTO provider_connections (id, user_id, provider, provider_user_id, status, connected_at)
     VALUES ($1, $2, 'calendar', 'primary', 'connected', now())
     ON CONFLICT (user_id, provider) DO NOTHING`,
    [randomUUID(), owner],
  );
}

/** Stops the sync and takes the calendar's workouts off the plan from `today` on, except those done. */
export async function disconnectCalendar(owner: string, today: string) {
  // The connection goes first and by itself. That waits for a sync that's running, so nothing it adds is missed.
  await getDatabasePool().query("DELETE FROM provider_connections WHERE user_id = $1 AND provider = 'calendar'", [owner]);
  await getDatabasePool().query(
    `DELETE FROM planned_workouts
      WHERE user_id = $1 AND calendar_event IS NOT NULL AND (hidden OR (workout_date >= $2::date AND NOT done))`,
    [owner, today],
  );
}

/** Makes the plan match the calendar from `today` on, all or nothing. False when no calendar is connected. */
export async function saveCalendar(owner: string, today: string, entries: CalendarEntry[]): Promise<boolean> {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    // Also holds the row, so two syncs, or a sync and a disconnect, take turns.
    const connection = await client.query(
      `UPDATE provider_connections SET last_successful_sync_at = now(), updated_at = now()
        WHERE user_id = $1 AND provider = 'calendar' AND status = 'connected'`,
      [owner],
    );
    if (!connection.rowCount) {
      await client.query("ROLLBACK");
      return false;
    }
    const { rows } = await client.query<LinkedWorkout>(
      `SELECT id, calendar_event AS event, calendar_seen AS seen, workout_date::text AS date, activity, name, minutes, hard, done
         FROM planned_workouts
        WHERE user_id = $1 AND calendar_event IS NOT NULL AND (workout_date >= $2::date OR calendar_event = ANY($3))
        ORDER BY workout_date, created_at, id`,
      [owner, today, entries.map(({ event }) => event)],
    );
    const { add, update, remove } = matchCalendar(rows, entries, today);
    if (remove.length)
      await client.query("DELETE FROM planned_workouts WHERE user_id = $1 AND id = ANY($2::uuid[])", [owner, remove]);
    for (const { id, event, seen, workout } of update)
      await client.query(
        `UPDATE planned_workouts SET workout_date = $3, activity = $4, name = $5, minutes = $6, hard = $7,
           ${KEEP_LIGHTER}, calendar_event = $8, calendar_seen = $9, updated_at = now()
         WHERE user_id = $1 AND id = $2`,
        [owner, id, workout.date, workout.activity, workout.name, workout.minutes, workout.hard, event, seen],
      );
    if (add.length)
      await client.query(
        `INSERT INTO planned_workouts (user_id, workout_date, activity, name, minutes, hard, calendar_event, calendar_seen, created_at)
         SELECT $1, date, activity, name, minutes, hard, event, seen, now() + n * interval '1 microsecond'
           FROM unnest($2::date[], $3::text[], $4::text[], $5::smallint[], $6::boolean[], $7::text[], $8::text[])
             WITH ORDINALITY AS entry (date, activity, name, minutes, hard, event, seen, n)`,
        [
          owner,
          add.map(({ date }) => date),
          add.map(({ activity }) => activity),
          add.map(({ name }) => name),
          add.map(({ minutes }) => minutes),
          add.map(({ hard }) => hard),
          add.map(({ event }) => event),
          add.map(seenIn),
        ],
      );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
