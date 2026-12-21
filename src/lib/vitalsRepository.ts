import "server-only";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { getDatabasePool } from "./database";
import type { DayVitals } from "@/types/metrics";
import { pickHrv } from "./promptHistory";

export type { DayVitals };
export type VitalsSource = "apple_health" | "garmin" | "oura";

// Heart readings from export files land in daily_metric_aggregates, one row per day and metric.
// Importing the same day again replaces its value, so a newer export can fill in days
// whose totals were already saved. Apple Health measures HRV as SDNN; Garmin and Oura
// measure it as RMSSD. The two aren't comparable, so they're kept under separate keys.
const SOURCES: Record<VitalsSource, { hrvKey: "hrv_sdnn" | "hrv_rmssd"; policy: string; fingerprint: string }> = {
  apple_health: { hrvKey: "hrv_sdnn", policy: "apple_health_preferred_device", fingerprint: "apple_health_export" },
  garmin: { hrvKey: "hrv_rmssd", policy: "garmin_daily_summary", fingerprint: "garmin_export" },
  oura: { hrvKey: "hrv_rmssd", policy: "oura_main_sleep", fingerprint: "oura_export" },
};
const METHOD = "mean";
const VERSION = 1;

export async function saveVitals(
  owner: string,
  days: DayVitals[],
  source: VitalsSource = "apple_health",
  // A sync runs every day, so it keeps to its own readings. Otherwise two connected
  // services would keep replacing each other's.
  { db = getDatabasePool(), keepOtherSources = false }: { db?: Pick<PoolClient, "query">; keepOtherSources?: boolean } = {},
) {
  const { hrvKey, policy, fingerprint } = SOURCES[source];
  const rows = days.flatMap((day) => [
    ...(day.hrv !== null ? [[day.date, hrvKey, day.hrv, "ms"] as const] : []),
    ...(day.restingHeartRate !== null ? [[day.date, "resting_heart_rate", day.restingHeartRate, "bpm"] as const] : []),
    ...(day.highHeartRateAlerts ? [[day.date, "high_heart_rate_alerts", day.highHeartRateAlerts, "count"] as const] : []),
  ]);
  if (!rows.length) return { saved: 0 };
  await db.query(
    `INSERT INTO daily_metric_aggregates (id, user_id, local_date, metric_key, value, unit, aggregation_method,
       selected_source_policy, input_fingerprint, aggregation_version)
     SELECT id, $1, local_date, metric_key, value, unit,
            CASE WHEN metric_key = 'high_heart_rate_alerts' THEN 'sum' ELSE $7 END, $8, $9, $10
       FROM unnest($2::uuid[], $3::date[], $4::text[], $5::numeric[], $6::text[])
            AS r(id, local_date, metric_key, value, unit)
     ON CONFLICT (user_id, local_date, metric_key, aggregation_version)
     DO UPDATE SET value = EXCLUDED.value, unit = EXCLUDED.unit,
       selected_source_policy = EXCLUDED.selected_source_policy,
       input_fingerprint = EXCLUDED.input_fingerprint, computed_at = now()
     WHERE NOT $11 OR daily_metric_aggregates.selected_source_policy = EXCLUDED.selected_source_policy`,
    [
      owner,
      rows.map(() => randomUUID()),
      rows.map((r) => r[0]),
      rows.map((r) => r[1]),
      rows.map((r) => r[2]),
      rows.map((r) => r[3]),
      METHOD,
      policy,
      fingerprint,
      VERSION,
      keepOtherSources,
    ],
  );
  return { saved: new Set(rows.map((r) => r[0])).size };
}

/** The last year of heart readings by day. HRV uses one kind only (see pickHrv). */
export async function readVitals(owner: string): Promise<DayVitals[]> {
  const { rows } = await getDatabasePool().query<{ date: string; metric_key: string; value: string }>(
    `SELECT DISTINCT ON (local_date, metric_key) local_date::text AS date, metric_key, value
       FROM daily_metric_aggregates
      WHERE user_id = $1 AND metric_key IN ('hrv_sdnn', 'hrv_rmssd', 'resting_heart_rate', 'high_heart_rate_alerts') AND value IS NOT NULL
        AND local_date > CURRENT_DATE - 366
      ORDER BY local_date, metric_key, aggregation_version DESC`,
    [owner],
  );
  const pick = (key: string) => rows.filter((r) => r.metric_key === key).map((r) => ({ date: r.date, value: Number(r.value) }));
  const days = new Map<string, DayVitals>();
  const day = (date: string) => {
    if (!days.has(date)) days.set(date, { date, hrv: null, restingHeartRate: null });
    return days.get(date)!;
  };
  for (const { date, value } of pickHrv(pick("hrv_sdnn"), pick("hrv_rmssd"))) day(date).hrv = value;
  for (const { date, value } of pick("resting_heart_rate")) day(date).restingHeartRate = value;
  for (const { date, value } of pick("high_heart_rate_alerts")) day(date).highHeartRateAlerts = value;
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
