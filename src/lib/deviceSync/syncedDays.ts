import "server-only";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { ImportedDay } from "@/lib/fileImports/types";
import type { SyncProvider } from "./providers";

const TOTALS = [
  ["steps", "steps", "steps"],
  ["moveCalories", "move_calories", "move_calories"],
  ["restMinutes", "rest_minutes", "rest"],
  ["breatheMinutes", "breathwork_minutes", "breathwork"],
] as const;
type Column = (typeof TOTALS)[number][1];

type SavedDay = Record<Column, number | null> & { id: string; date: string; manually_corrected: boolean };

/**
 * Saves synced days inside the caller's transaction and returns how many changed.
 *
 * A blank total is filled in. A total this service wrote before is updated, so today's
 * steps keep up. Everything else is left alone: other sources' numbers, days corrected
 * by hand, and days the owner deleted.
 */
export async function saveSyncedDays(
  client: PoolClient,
  userId: string,
  provider: SyncProvider | "apple_health",
  days: ImportedDay[],
): Promise<number> {
  if (!days.length) return 0;
  const dates = days.map((day) => day.date);
  const saved = new Map(
    (
      await client.query<SavedDay>(
        `SELECT id, metric_date::text AS date, steps, move_calories, rest_minutes, breathwork_minutes, manually_corrected
           FROM daily_metrics WHERE user_id = $1 AND metric_date = ANY($2::date[]) ORDER BY metric_date FOR UPDATE`,
        [userId, dates],
      )
    ).rows.map((row) => [row.date, row]),
  );
  const written = new Map<string, Map<string, number>>();
  for (const row of (
    await client.query<{ date: string; metric_type: string; value: number }>(
      `SELECT local_date::text AS date, metric_type, value FROM synced_day_totals
        WHERE user_id = $1 AND provider = $2 AND local_date = ANY($3::date[])`,
      [userId, provider, dates],
    )
  ).rows) {
    if (!written.has(row.date)) written.set(row.date, new Map());
    written.get(row.date)!.set(row.metric_type, row.value);
  }

  let changed = 0;
  for (const day of days) {
    const existing = saved.get(day.date);
    const before = written.get(day.date);
    if (existing ? existing.manually_corrected : before) continue;

    const updates = TOTALS.filter(([key, column, type]) => {
      const value = day[key];
      if (value === null) return false;
      const current = existing?.[column] ?? null;
      return current === null || (current === before?.get(type) && current !== value);
    });
    if (!updates.length) continue;

    let id = existing?.id;
    if (id) {
      await client.query(
        `UPDATE daily_metrics SET ${updates.map(([, column], index) => `${column} = $${index + 2}`).join(", ")},
                updated_at = clock_timestamp() WHERE id = $1`,
        [id, ...updates.map(([key]) => day[key])],
      );
    } else {
      id = randomUUID();
      const inserted = await client.query(
        `INSERT INTO daily_metrics (id, user_id, metric_date, source, steps, move_calories, rest_minutes, breathwork_minutes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, metric_date) DO NOTHING`,
        [id, userId, day.date, provider, day.steps, day.moveCalories, day.restMinutes, day.breatheMinutes],
      );
      // Saved by something else a moment ago. The next sync fills it in.
      if (!inserted.rowCount) continue;
    }

    if (updates.some(([key]) => key === "breatheMinutes")) {
      await client.query("DELETE FROM metric_contributions WHERE daily_metric_id = $1 AND metric_type = 'breathwork'", [id]);
      for (const session of day.breathworkSessions ?? [])
        await client.query(
          `INSERT INTO metric_contributions (id, daily_metric_id, metric_type, name, duration_minutes, quantity)
           VALUES ($1, $2, 'breathwork', $3, $4, $4)`,
          [randomUUID(), id, session.name, session.durationMinutes],
        );
    }
    await client.query(
      `INSERT INTO synced_day_totals (user_id, provider, local_date, metric_type, value)
       SELECT $1, $2, $3, * FROM unnest($4::text[], $5::integer[])
       ON CONFLICT (user_id, provider, local_date, metric_type) DO UPDATE SET value = EXCLUDED.value, synced_at = now()`,
      [userId, provider, day.date, updates.map(([, , type]) => type), updates.map(([key]) => day[key])],
    );
    changed++;
  }
  return changed;
}
