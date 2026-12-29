import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { parseCalendar } from "@/lib/weekCalendar";
import { connectCalendar, disconnectCalendar, saveCalendar } from "@/lib/weekCalendarRepository";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

/** Room for four full weeks of long titles. */
const MAX_BYTES = 128 * 1024;

/** Turns the sync on. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    await connectCalendar(owner);
    return ok({ connected: true });
  } catch {
    console.error("Unable to connect a calendar.");
    return unavailable();
  }
}

/** Turns the sync off. The calendar's workouts come off the plan from `?from=`, which is today. */
export async function DELETE(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const today = weekStart(request);
  if (today instanceof Response) return today;
  try {
    await disconnectCalendar(owner, today);
    return ok({ connected: false });
  } catch {
    console.error("Unable to disconnect a calendar.");
    return unavailable();
  }
}

/** Makes the plan match the calendar. Body: `today`, and `workouts` with every one from today on. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  const body = await readJsonObject(request, MAX_BYTES);
  if (body instanceof Response) return body;
  const parsed = parseCalendar(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    if (!(await saveCalendar(owner, parsed.today, parsed.entries)))
      return apiError(409, "Your calendar isn't connected any more. Connect it again to keep it in your week.");
    return await weekAnswer(owner, from);
  } catch {
    console.error("Unable to save a calendar's workouts.");
    return unavailable();
  }
}
