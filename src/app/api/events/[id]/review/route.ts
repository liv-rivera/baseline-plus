import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { OUTCOMES, parseEventReview } from "@/lib/eventPlans";
import { reviewEventPlan } from "@/lib/eventPlansRepository";
import { eventsAnswer } from "@/lib/eventPlansResponse";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Say how it went, or that you're sitting it out. Body: `outcome` (or null to take it back) and `nextTime`. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseEventReview(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  const { id } = await context.params;
  try {
    if (!(await reviewEventPlan(owner, id, parsed.review))) return apiError(404, "That event no longer exists.");
    const reply = OUTCOMES.find((outcome) => outcome.id === parsed.review.outcome)?.reply;
    return await eventsAnswer(owner, { id, message: reply ?? "Saved." });
  } catch {
    console.error("Unable to save how an event went.");
    return unavailable();
  }
}
