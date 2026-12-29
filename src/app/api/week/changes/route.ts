import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { parseChanges } from "@/lib/weekPlan";
import { changeWorkouts } from "@/lib/weekPlanRepository";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

/** Save lighter versions, bring originals back, or mark workouts done. All of them, or none. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseChanges(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    if (!(await changeWorkouts(owner, parsed.changes)))
      return apiError(409, "Your week has changed since you opened it. Go back and try again.");
    return await weekAnswer(owner, from, "Week saved.");
  } catch {
    console.error("Unable to change the weekly plan.");
    return unavailable();
  }
}
