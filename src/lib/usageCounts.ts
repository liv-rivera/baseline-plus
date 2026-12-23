import "server-only";

import { after } from "next/server";
import { ownerEmail } from "@/lib/betaInvites";
import { getDatabasePool } from "@/lib/database";
import { describeError } from "@/lib/serverLog";
import type { UsageFeature } from "@/lib/usageFeatures";

/**
 * Private usage counts for the beta (migration 020). One row per person, day and part of the app,
 * kept in our own database. Nothing is counted until the owner starts it in Settings > Beta usage,
 * and never for someone who turned it off, the owner or the demo account.
 */

const DEMO_EMAIL = "demo@baseline.example";
const TODAY = "(now() AT TIME ZONE 'utc')::date";

/** Accounts that aren't testers. */
const notTesters = () => [DEMO_EMAIL, ownerEmail() ?? ""];

const MAY_COUNT = `EXISTS (SELECT 1 FROM usage_counting WHERE enabled)
  AND NOT EXISTS (SELECT 1 FROM usage_choices WHERE user_id = u.id AND NOT enabled)
  AND lower(u.email) <> ALL($2::text[])`;

/** Whether this person's browser should report the pages they open. False when the answer can't be read. */
export async function isCounted(owner: string): Promise<boolean> {
  try {
    const { rowCount } = await getDatabasePool().query(`SELECT 1 FROM users u WHERE u.id = $1 AND ${MAY_COUNT}`, [owner, notTesters()]);
    return Boolean(rowCount);
  } catch {
    console.error("Unable to read whether usage is counted.");
    return false;
  }
}

/** Counts a feature for today. A second use on the same day changes nothing. */
export async function countUse(owner: string, ...features: UsageFeature[]): Promise<void> {
  await getDatabasePool().query(
    `INSERT INTO usage_days (user_id, day, feature)
     SELECT u.id, ${TODAY}, f FROM users u, unnest($3::text[]) AS f WHERE u.id = $1 AND ${MAY_COUNT}
     ON CONFLICT DO NOTHING`,
    [owner, notTesters(), features],
  );
}

/** Counts once the response has gone out, so it can't slow down or break what the person was doing. */
export function countUseSoon(owner: string, ...features: UsageFeature[]) {
  try {
    after(() => countUse(owner, ...features).catch(() => console.error("Unable to count a use.")));
  } catch {
    // Outside a request there's nothing to wait for, and a missed count must never fail a save.
  }
}

/** Counts a failure by place and type of error. The message, the address and the person are left out. */
export async function countError(place: string, kind: string): Promise<void> {
  try {
    await getDatabasePool().query(
      `INSERT INTO error_counts AS e (day, place, kind)
       SELECT ${TODAY}, $1, $2 WHERE EXISTS (SELECT 1 FROM usage_counting WHERE enabled)
       ON CONFLICT (day, place, kind) DO UPDATE SET times = e.times + 1`,
      [place.slice(0, 120), kind.slice(0, 80)],
    );
  } catch {
    console.error("Unable to count an error.");
  }
}

/** An error's type and code. A name that isn't a plain word is dropped in case it holds something else. */
export function errorKind(error: unknown): string {
  const kind = describeError(error);
  return kind && /^[A-Za-z0-9_]{1,40}(?: \([A-Z0-9_]+\))?$/.test(kind) ? kind : "Error";
}

/** What the person chose. Allowed until they turn it off. */
export async function readUsageChoice(owner: string): Promise<boolean> {
  const { rows } = await getDatabasePool().query<{ enabled: boolean }>("SELECT enabled FROM usage_choices WHERE user_id = $1", [owner]);
  return rows[0]?.enabled ?? true;
}

/** Turning it off also deletes what was counted. Turning it back on starts from today. */
export async function saveUsageChoice(owner: string, enabled: boolean): Promise<void> {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO usage_choices AS c (user_id, enabled, counted_from) VALUES ($1, $2, ${TODAY})
       ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled, counted_from = EXCLUDED.counted_from
         WHERE c.enabled <> EXCLUDED.enabled`,
      [owner, enabled],
    );
    if (!enabled) await client.query("DELETE FROM usage_days WHERE user_id = $1", [owner]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** The owner's switch for the whole site. Each start measures everyone's weeks from that day. */
export async function setCounting(enabled: boolean): Promise<void> {
  await getDatabasePool().query(
    `UPDATE usage_counting SET enabled = $1, since = CASE WHEN $1 THEN ${TODAY} ELSE since END WHERE enabled <> $1`,
    [enabled],
  );
}

/** Removes counts older than 12 months, and any that landed while someone was turning counting off. */
export async function tidyUsage(): Promise<void> {
  const db = getDatabasePool();
  await db.query(
    `DELETE FROM usage_days d WHERE d.day < ${TODAY} - interval '12 months'
       OR EXISTS (SELECT 1 FROM usage_choices c WHERE c.user_id = d.user_id AND NOT c.enabled)`,
  );
  await db.query(`DELETE FROM error_counts WHERE day < ${TODAY} - interval '12 months'`);
}

export interface UsageReport {
  enabled: boolean;
  since: string | null;
  /** Everyone with an account except the owner and the demo account. */
  accounts: number;
  confirmed: number;
  optedOut: number;
  /** Confirmed people whose use may be counted. Every figure below is out of these. */
  counted: number;
  started: number;
  active7: number;
  active28: number;
  /** `of` is how many people have been around long enough for that week to be over. */
  weeks: { week: number; returned: number; of: number }[];
  features: Partial<Record<UsageFeature, number>>;
  errors: { place: string; kind: string; times: number; lastDay: string }[];
}

// Day 0 is the day someone joined (or counting started, if later). Week 1 is days 1 to 7.
const WEEKS = [1, 2, 4];

/** Totals only: this never returns who did what. */
export async function readUsageReport(): Promise<UsageReport> {
  const db = getDatabasePool();
  const people = `people AS (
    SELECT u.id, GREATEST((u.created_at AT TIME ZONE 'utc')::date, s.since, c.counted_from) AS start
      FROM users u CROSS JOIN usage_counting s LEFT JOIN usage_choices c ON c.user_id = u.id
     WHERE u.email_verified AND COALESCE(c.enabled, true) AND lower(u.email) <> ALL($1::text[]))`;
  const [totals, weeks, features, errors] = await Promise.all([
    db.query(
      `WITH ${people},
       used AS (SELECT d.* FROM usage_days d JOIN people p ON p.id = d.user_id)
       SELECT s.enabled, s.since::text AS since,
         (SELECT count(*)::int FROM users WHERE lower(email) <> ALL($1::text[])) AS accounts,
         (SELECT count(*)::int FROM users WHERE email_verified AND lower(email) <> ALL($1::text[])) AS confirmed,
         (SELECT count(*)::int FROM usage_choices c JOIN users u ON u.id = c.user_id
           WHERE NOT c.enabled AND lower(u.email) <> ALL($1::text[])) AS "optedOut",
         (SELECT count(*)::int FROM people) AS counted,
         (SELECT count(DISTINCT user_id)::int FROM used WHERE feature IN ('check_in', 'import')) AS started,
         (SELECT count(DISTINCT user_id)::int FROM used WHERE day > ${TODAY} - 7) AS active7,
         (SELECT count(DISTINCT user_id)::int FROM used WHERE day > ${TODAY} - 28) AS active28
       FROM usage_counting s`,
      [notTesters()],
    ),
    db.query<{ week: number; returned: number; of: number }>(
      `WITH ${people}
       SELECT w AS week, count(p.id)::int AS of,
         count(p.id) FILTER (WHERE EXISTS (SELECT 1 FROM usage_days d WHERE d.user_id = p.id
           AND d.day BETWEEN p.start + (w * 7 - 6) AND p.start + w * 7))::int AS returned
       FROM unnest($2::int[]) AS w LEFT JOIN people p ON p.start + w * 7 < ${TODAY}
       GROUP BY w ORDER BY w`,
      [notTesters(), WEEKS],
    ),
    db.query<{ feature: UsageFeature; people: number }>(
      `WITH ${people}
       SELECT d.feature, count(DISTINCT d.user_id)::int AS people
         FROM usage_days d JOIN people p ON p.id = d.user_id
        WHERE d.day > ${TODAY} - 28 GROUP BY d.feature`,
      [notTesters()],
    ),
    db.query<{ place: string; kind: string; times: number; lastDay: string }>(
      `SELECT place, kind, sum(times)::int AS times, max(day)::text AS "lastDay"
         FROM error_counts WHERE day > ${TODAY} - 28 GROUP BY place, kind ORDER BY times DESC, place, kind LIMIT 50`,
    ),
  ]);
  return {
    ...totals.rows[0],
    weeks: weeks.rows,
    features: Object.fromEntries(features.rows.map((row) => [row.feature, row.people])),
    errors: errors.rows,
  };
}
