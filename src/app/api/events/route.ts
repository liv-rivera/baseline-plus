import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { parseEventDetails } from "@/lib/eventPlans";
import { addEventPlan } from "@/lib/eventPlansRepository";
import { EVENT_MAX_BYTES, eventsAnswer } from "@/lib/eventPlansResponse";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Every event with its plan, and what the form asks. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    return await eventsAnswer(owner);
  } catch {
    console.error("Unable to read event plans.");
    return unavailable();
  }
}

/** Add an event. Body: `name`, `date`, `startTime`, `place` and `plan`. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request, EVENT_MAX_BYTES);
  if (body instanceof Response) return body;
  const parsed = parseEventDetails(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    const id = await addEventPlan(owner, parsed.event);
    if (!id) return apiError(400, "That's as many events as Baseline+ can hold. Delete an old one first.");
    return await eventsAnswer(owner, { id, message: "Plan saved." }, 201);
  } catch {
    console.error("Unable to add an event plan.");
    return unavailable();
  }
}
