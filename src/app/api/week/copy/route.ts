import { apiError, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { copyWeekBefore } from "@/lib/weekPlanRepository";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

/** Fill an empty week, starting on `?from=`, with the workouts of the week before it as first planned. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  try {
    if (!(await copyWeekBefore(owner, from))) return apiError(400, "The week before has nothing to copy.");
    return await weekAnswer(owner, from, "Copied the week before.");
  } catch {
    console.error("Unable to copy a week.");
    return unavailable();
  }
}
