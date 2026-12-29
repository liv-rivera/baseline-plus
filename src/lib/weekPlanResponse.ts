import "server-only";
import { readAboutYou } from "./aboutYouRepository";
import { apiError, ok } from "./apiSession";
import { isPlanDate, WEEK_LIMITS } from "./weekPlan";
import { listWorkouts } from "./weekPlanRepository";

/** The first day to send, from `?from=`. */
export function weekStart(request: Request): string | Response {
  const from = new URL(request.url).searchParams.get("from");
  return isPlanDate(from) ? from : apiError(400, "Send from as YYYY-MM-DD.");
}

/** The choice in About you for ME/CFS and Long COVID. */
const CRASHES = "me-cfs";

/** What the week screens show. Each change answers with it too. `crashProne` keeps lighter versions shorter. */
export async function weekAnswer(owner: string, from: string, message?: string, status = 200) {
  const [workouts, about] = await Promise.all([listWorkouts(owner, from), readAboutYou(owner)]);
  return ok(
    { from, workouts, crashProne: about.conditions.includes(CRASHES), limits: WEEK_LIMITS, ...(message ? { message } : {}) },
    status,
  );
}
