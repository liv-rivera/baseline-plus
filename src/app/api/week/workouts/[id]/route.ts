import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { parseWorkout } from "@/lib/weekPlan";
import { deleteWorkout, updateWorkout } from "@/lib/weekPlanRepository";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const gone = () => apiError(404, "That workout no longer exists.");

/** Change a planned workout. The body is the whole workout, as for POST /api/week/workouts. */
export async function PUT(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseWorkout(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  const { id } = await context.params;
  try {
    if (!(await updateWorkout(owner, id, parsed.workout))) return gone();
    return await weekAnswer(owner, from, "Workout saved.");
  } catch {
    console.error("Unable to change a planned workout.");
    return unavailable();
  }
}

export async function DELETE(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  const { id } = await context.params;
  try {
    if (!(await deleteWorkout(owner, id))) return gone();
    return await weekAnswer(owner, from, "Workout removed.");
  } catch {
    console.error("Unable to remove a planned workout.");
    return unavailable();
  }
}
