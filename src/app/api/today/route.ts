import { apiError, ok, requestedDate, requireOwner, unavailable } from "@/lib/apiSession";
import { validDay } from "@/lib/journal";
import { countUseSoon } from "@/lib/usageCounts";
import { readTodaySummary } from "@/lib/todaySummary";

export const runtime = "nodejs";

/**
 * Today's summary for the phone app. Send `?date=YYYY-MM-DD` with the phone's local date;
 * without it the server's UTC date is used, which can be a day off.
 */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const date = requestedDate(request);
  if (!validDay(date)) return apiError(400, "Use a real calendar date in YYYY-MM-DD format.");
  try {
    const summary = await readTodaySummary(owner, date);
    // Only the phone app asks for this, on its Today screen.
    countUseSoon(owner, "iphone_app", "dashboard");
    return ok(summary);
  } catch {
    console.error("Unable to read today's summary.");
    return unavailable();
  }
}
