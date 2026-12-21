import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, ok, unavailable } from "@/lib/apiSession";
import { syncEveryone } from "@/lib/deviceSync/sync";

export const maxDuration = 300;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** The daily sync. Vercel calls it on the schedule in vercel.json with CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const sent = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(sent), digest(`Bearer ${secret}`))) return apiError(401, "Not allowed.");
  try {
    // Stop starting new syncs with a minute to spare for the last one.
    return ok(await syncEveryone(230_000));
  } catch {
    console.error("Unable to run the daily device sync.");
    return unavailable();
  }
}
