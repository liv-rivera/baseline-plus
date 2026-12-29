import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { parseWorkout } from "@/lib/weekPlan";
import { addWorkout } from "@/lib/weekPlanRepository";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

/** Plan a workout. Body: `date`, `activity`, `name`, `minutes` and `hard`. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseWorkout(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    if (!(await addWorkout(owner, parsed.workout))) return apiError(400, "That day is full. Pick another one.");
    return await weekAnswer(owner, from, "Workout saved.", 201);
  } catch {
    console.error("Unable to add a planned workout.");
    return unavailable();
  }
}
