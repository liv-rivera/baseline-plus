import "server-only";
import { getDatabasePool } from "./database";
import { PROMPT_RULES, type MetricDay } from "./checkInPrompts";
import type { PromptMetric } from "./checkInValues";

// Reads what the check-in prompts compare (T265): the check-in date and the 28 days before.
// - HRV and resting heart rate come from daily_metric_aggregates (hrv_sdnn or hrv_rmssd in
//   ms, resting_heart_rate in bpm). Only the newest aggregation of a day counts. SDNN (Apple
//   Health) and RMSSD (Garmin, Oura) run on different scales, so the window uses whichever
//   one has more days in it and never mixes them.
// - Sleep is the asleep total from Apple Health, Garmin or Oura, which the importers file
//   under the date you woke up, so the check-in date's value is last night. Manual and CSV
//   "rest" minutes aren't sleep and are left out. A Strava day can only have sleep that one of
//   those filled in, so it counts too. So does the sample account's made-up sleep.
export async function readPromptHistory(owner: string, date: string): Promise<Record<PromptMetric, MetricDay[]>> {
  const db = getDatabasePool();
  const window = PROMPT_RULES.windowDays;
  const [vitals, sleep] = await Promise.all([
    db.query<{ date: string; metric_key: "hrv_sdnn" | "hrv_rmssd" | "resting_heart_rate"; value: string }>(
      `SELECT DISTINCT ON (local_date, metric_key) local_date::text AS date, metric_key, value
         FROM daily_metric_aggregates
        WHERE user_id = $1 AND metric_key IN ('hrv_sdnn', 'hrv_rmssd', 'resting_heart_rate') AND value IS NOT NULL
          AND local_date BETWEEN $2::date - $3::int AND $2::date
        ORDER BY local_date, metric_key, aggregation_version DESC`,
      [owner, date, window],
    ),
    db.query<{ date: string; value: number }>(
      `SELECT metric_date::text AS date, rest_minutes AS value
         FROM daily_metrics
        WHERE user_id = $1 AND source IN ('apple_health', 'garmin', 'oura', 'strava', 'demo') AND rest_minutes IS NOT NULL
          AND metric_date BETWEEN $2::date - $3::int AND $2::date`,
      [owner, date, window],
    ),
  ]);
  const pick = (key: string) =>
    vitals.rows.filter((r) => r.metric_key === key).map((r) => ({ date: r.date, value: Number(r.value) }));
  return {
    hrv: pickHrv(pick("hrv_sdnn"), pick("hrv_rmssd")),
    resting_heart_rate: pick("resting_heart_rate"),
    sleep_duration: sleep.rows.map((r) => ({ date: r.date, value: r.value })),
  };
}

/** SDNN and RMSSD aren't comparable, so the prompts use one kind: whichever covers more days (SDNN on a tie). */
export function pickHrv(sdnn: MetricDay[], rmssd: MetricDay[]): MetricDay[] {
  return rmssd.length > sdnn.length ? rmssd : sdnn;
}
