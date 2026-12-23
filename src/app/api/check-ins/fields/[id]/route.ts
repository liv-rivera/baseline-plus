import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { questionsChanged } from "@/lib/checkInQuestions";
import { listCheckInFields, setCheckInFieldRetired } from "@/lib/checkIns";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Hide a question or show it again. Body: `{ "hidden": true }`. Its answers are kept either way. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { hidden } = body;
  if (typeof hidden !== "boolean") return apiError(400, "Say whether the question is hidden.");
  const { id } = await context.params;
  try {
    const known = (await listCheckInFields(owner, { includeRetired: true })).some((field) => field.id === id);
    if (!known) return apiError(404, "That question no longer exists.");
    const result = await setCheckInFieldRetired(owner, id, hidden);
    // The question exists, so the only thing left to refuse is a name that's taken.
    if (!result.ok) return apiError(400, "Another question on your check-in has the same name. Hide that one first.");
    const { label } = result.field;
    return await questionsChanged(owner, hidden ? `${label} is hidden. Its answers are kept.` : `${label} is back on your check-in.`);
  } catch {
    console.error("Unable to hide or show a check-in question.");
    return unavailable();
  }
}
