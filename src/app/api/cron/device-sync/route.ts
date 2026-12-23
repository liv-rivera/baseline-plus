import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, ok, unavailable } from "@/lib/apiSession";
import { syncEveryone } from "@/lib/deviceSync/sync";
import { tidyUsage } from "@/lib/usageCounts";

export const maxDuration = 300;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** The daily sync, plus clearing out old usage counts. Vercel calls it on the schedule in vercel.json with CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const sent = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(sent), digest(`Bearer ${secret}`))) return apiError(401, "Not allowed.");
  // The Privacy Policy says usage counts go after 12 months. A failure here must not stop the sync.
  await tidyUsage().catch(() => console.error("Unable to delete old usage counts."));
  try {
    // Stop starting new syncs with a minute to spare for the last one.
    return ok(await syncEveryone(230_000));
  } catch {
    console.error("Unable to run the daily device sync.");
    return unavailable();
  }
}
