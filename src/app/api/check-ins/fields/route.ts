import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { questionsChanged, readCheckInQuestions } from "@/lib/checkInQuestions";
import { addCheckInField, reorderCheckInFields } from "@/lib/checkIns";
import { CHECK_IN_FIELD_KINDS, type CheckInFieldKind } from "@/lib/checkInValues";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** The questions on the check-in, the hidden ones, and the starter sets with something to add. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    return ok(await readCheckInQuestions(owner));
  } catch {
    console.error("Unable to read check-in questions.");
    return unavailable();
  }
}

/** Add a question. Body: `{ "label": "Dizziness", "kind": "score", "unit"?: "mg" }`. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { label, unit } = body;
  const kind = body.kind as CheckInFieldKind;
  if (typeof label !== "string") return apiError(400, "Give the question a name.");
  if (!CHECK_IN_FIELD_KINDS.includes(kind) || kind === "notes") return apiError(400, "Choose a type of answer.");
  if (unit !== undefined && unit !== null && typeof unit !== "string") return apiError(400, "The unit must be text.");
  try {
    const result = await addCheckInField(owner, { label, kind, unit: kind === "number" ? unit?.trim() || null : null });
    if (!result.ok) return apiError(400, result.message);
    return await questionsChanged(owner, `Added ${result.field.label}.`, 201);
  } catch {
    console.error("Unable to add a check-in question.");
    return unavailable();
  }
}

/** Set the order. Body: `{ "order": ["<field id>", ...] }`, with every question on the check-in exactly once. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { order } = body;
  if (!Array.isArray(order) || !order.every((id): id is string => typeof id === "string"))
    return apiError(400, "Send the order as a list of field ids.");
  try {
    if (!(await reorderCheckInFields(owner, order)))
      return apiError(409, "Your questions changed somewhere else, so the order wasn't saved. Try again.");
    return await questionsChanged(owner, "Order saved.");
  } catch {
    console.error("Unable to reorder check-in questions.");
    return unavailable();
  }
}
