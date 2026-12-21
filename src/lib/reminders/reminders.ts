import "server-only";
import { getDatabasePool } from "@/lib/database";
import { sendPush, type PushMessage } from "./push";
import type { PushSubscriptionInput } from "./subscription";

// Nothing about health goes in a notification: it can show on a locked screen.
const REMINDER: PushMessage = { title: "How was today?", body: "A few taps and your check-in is done." };
const CONFIRMATION: PushMessage = { title: "Reminders are on", body: "This is what your daily check-in reminder will look like." };

type SubscriptionRow = { endpoint: string; p256dh: string; auth: string };
const toSubscription = (row: SubscriptionRow): PushSubscriptionInput => ({
  endpoint: row.endpoint,
  keys: { p256dh: row.p256dh, auth: row.auth },
});

export async function getReminderHour(owner: string): Promise<number | null> {
  const { rows } = await getDatabasePool().query<{ reminder_hour: number | null }>(
    "SELECT reminder_hour FROM check_in_settings WHERE user_id = $1",
    [owner],
  );
  return rows[0]?.reminder_hour ?? null;
}

/** Turns the reminder on for this browser, or changes its hour. False when the time zone isn't a real one. */
export async function saveReminder(owner: string, subscription: PushSubscriptionInput, hour: number, timeZone: string): Promise<boolean> {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    // Checked here, not just in the browser: one unknown zone would break the hourly query for everyone.
    const { rowCount } = await client.query(
      `INSERT INTO check_in_settings (user_id, reminder_hour, reminder_time_zone)
       SELECT $1, $2, name FROM pg_timezone_names WHERE name = $3
       ON CONFLICT (user_id) DO UPDATE SET reminder_hour = EXCLUDED.reminder_hour,
         reminder_time_zone = EXCLUDED.reminder_time_zone, updated_at = clock_timestamp()`,
      [owner, hour, timeZone],
    );
    if (rowCount) {
      // A shared browser belongs to whoever turned reminders on last.
      await client.query(
        `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES ($1, $2, $3, $4)
         ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
        [subscription.endpoint, owner, subscription.keys.p256dh, subscription.keys.auth],
      );
    }
    await client.query("COMMIT");
    return Boolean(rowCount);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Stops reminders on one browser. The hour is cleared once no browser is left. */
export async function removeReminder(owner: string, endpoint: string) {
  const db = getDatabasePool();
  await db.query("DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2", [endpoint, owner]);
  await db.query(
    `UPDATE check_in_settings SET reminder_hour = NULL, updated_at = clock_timestamp()
      WHERE user_id = $1 AND NOT EXISTS (SELECT 1 FROM push_subscriptions WHERE user_id = $1)`,
    [owner],
  );
}

export const sendConfirmation = (subscription: PushSubscriptionInput) => sendPush(subscription, CONFIRMATION);

/**
 * Reminds everyone whose chosen hour it is, unless they've already checked in today. The day is
 * marked first, so a run that Vercel repeats sends nothing twice, and the hour after counts too,
 * so one missed run doesn't lose the day.
 */
export async function sendDueReminders(now = new Date()) {
  const db = getDatabasePool();
  const { rows } = await db.query<SubscriptionRow>(
    `WITH due AS (
       UPDATE check_in_settings s
          SET reminder_sent_on = ($1::timestamptz AT TIME ZONE s.reminder_time_zone)::date
        WHERE s.reminder_hour IS NOT NULL
          AND extract(hour FROM $1::timestamptz AT TIME ZONE s.reminder_time_zone) BETWEEN s.reminder_hour AND s.reminder_hour + 1
          AND s.reminder_sent_on IS DISTINCT FROM ($1::timestamptz AT TIME ZONE s.reminder_time_zone)::date
          AND EXISTS (SELECT 1 FROM push_subscriptions p WHERE p.user_id = s.user_id)
          AND NOT EXISTS (
            SELECT 1 FROM daily_check_ins c
             WHERE c.user_id = s.user_id AND c.local_date = ($1::timestamptz AT TIME ZONE s.reminder_time_zone)::date)
       RETURNING s.user_id)
     SELECT p.endpoint, p.p256dh, p.auth FROM push_subscriptions p JOIN due USING (user_id)`,
    [now],
  );
  const results = await Promise.all(rows.map((row) => sendPush(toSubscription(row), REMINDER)));
  const gone = rows.filter((_, i) => results[i] === "gone").map((row) => row.endpoint);
  if (gone.length) await db.query("DELETE FROM push_subscriptions WHERE endpoint = ANY($1::text[])", [gone]);
  return {
    sent: results.filter((r) => r === "sent").length,
    expired: gone.length,
    failed: results.filter((r) => r === "failed").length,
  };
}
