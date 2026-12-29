import { requireOwner, unavailable } from "@/lib/apiSession";
import { weekAnswer, weekStart } from "@/lib/weekPlanResponse";

export const runtime = "nodejs";

/** Two weeks of planned workouts from `?from=YYYY-MM-DD`. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const from = weekStart(request);
  if (from instanceof Response) return from;
  try {
    return await weekAnswer(owner, from);
  } catch {
    console.error("Unable to read the weekly plan.");
    return unavailable();
  }
}
