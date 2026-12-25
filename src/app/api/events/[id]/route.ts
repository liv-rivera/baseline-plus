import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { parseEventDetails } from "@/lib/eventPlans";
import { deleteEventPlan, updateEventPlan } from "@/lib/eventPlansRepository";
import { EVENT_MAX_BYTES, eventsAnswer } from "@/lib/eventPlansResponse";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const gone = () => apiError(404, "That event no longer exists.");

/** Change an event and its plan. The body is the whole event, as for POST /api/events. */
export async function PUT(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request, EVENT_MAX_BYTES);
  if (body instanceof Response) return body;
  const parsed = parseEventDetails(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  const { id } = await context.params;
  try {
    if (!(await updateEventPlan(owner, id, parsed.event))) return gone();
    return await eventsAnswer(owner, { id, message: "Plan saved." });
  } catch {
    console.error("Unable to change an event plan.");
    return unavailable();
  }
}

export async function DELETE(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const { id } = await context.params;
  try {
    if (!(await deleteEventPlan(owner, id))) return gone();
    return await eventsAnswer(owner, { message: "Event deleted." });
  } catch {
    console.error("Unable to delete an event plan.");
    return unavailable();
  }
}
