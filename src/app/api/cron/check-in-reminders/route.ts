import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, ok, unavailable } from "@/lib/apiSession";
import { vapidPublicKey } from "@/lib/reminders/push";
import { sendDueReminders } from "@/lib/reminders/reminders";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Runs every hour. Vercel calls it on the schedules in vercel.json with CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const sent = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(sent), digest(`Bearer ${secret}`))) return apiError(401, "Not allowed.");
  // Without push keys there's nothing to send, so don't wake the database.
  if (!vapidPublicKey()) return ok({ sent: 0, expired: 0, failed: 0 });
  try {
    const result = await sendDueReminders();
    if (result.failed) console.error(`Check-in reminders: ${result.failed} could not be sent.`);
    return ok(result);
  } catch {
    console.error("Unable to send check-in reminders.");
    return unavailable();
  }
}
