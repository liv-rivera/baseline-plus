import "server-only";
import { ANALYSIS_LOCK } from "./analysis/analysisResults";
import { getDatabasePool } from "./database";

// Every table that holds a person's health records, in an order that never
// waits on a cascade. The account, sign-in methods and sessions stay so the
// person can keep using Baseline+ straight away. So does the check-in setup (which fields to ask and when), but not any answers.
//
// Connected devices go too, and go first: the next sync would bring the deleted
// days straight back, and a sync that's running saves nothing once its
// connection is gone.
export const RECORD_TABLES = [
  "provider_connections",
  "synced_day_totals",
  "activity_sources",
  "metric_observations",
  "daily_metric_aggregates",
  "recovery_scores",
  "activities",
  "provider_records",
  "imported_symptoms",
  "check_in_answers",
  "daily_check_ins",
  "daily_metrics", // metric_contributions go with it (ON DELETE CASCADE)
  "analysis_results",
  "usage_days",
  "event_plans",
  "planned_workouts",
  "coach_notes",
] as const;

/** What to tell the person once it's done. */
export const deletedMessage = (days: number) =>
  `Deleted ${days} ${days === 1 ? "day" : "days"} of records and all check-ins. Your account is still here.`;

export async function deleteAllRecords(owner: string) {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query(ANALYSIS_LOCK, [owner]);
    let days = 0;
    for (const table of RECORD_TABLES) {
      const result = await client.query(
        `DELETE FROM ${table} WHERE user_id = $1`,
        [owner],
      );
      if (table === "daily_metrics") days = result.rowCount ?? 0;
    }
    // Blank the questionnaire answers but keep the row, so it isn't asked again.
    await client.query(
      `UPDATE about_you SET birth_year = NULL, conditions = '{}', other_conditions = '', goals = '{}',
         activities = '{}', exercise_frequency = NULL, updated_at = now()
       WHERE user_id = $1`,
      [owner],
    );
    // Usage counts start again from today. Someone who turned them off stays off.
    await client.query(
      `INSERT INTO usage_choices (user_id, counted_from) VALUES ($1, (now() AT TIME ZONE 'utc')::date)
       ON CONFLICT (user_id) DO UPDATE SET counted_from = EXCLUDED.counted_from`,
      [owner],
    );
    await client.query("COMMIT");
    return { days };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
