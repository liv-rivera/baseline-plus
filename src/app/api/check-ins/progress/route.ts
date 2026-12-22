import { apiError, ok, requestedDate, requireOwner, unavailable } from "@/lib/apiSession";
import { readCheckInProgress } from "@/lib/checkInProgress";
import { validDay } from "@/lib/journal";

export const runtime = "nodejs";

/** What a check-in gives back: a line about the day and how close the first pattern is. Send the phone's local `?date=`. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const date = requestedDate(request);
  if (!validDay(date)) return apiError(400, "Use a real calendar date in YYYY-MM-DD format.");
  try {
    return ok(await readCheckInProgress(owner, date));
  } catch {
    console.error("Unable to read check-in progress.");
    return unavailable();
  }
}
