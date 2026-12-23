import { apiError, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { describePresetResult } from "@/lib/checkInPresets";
import { questionsChanged } from "@/lib/checkInQuestions";
import { applyCheckInPreset } from "@/lib/checkIns";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Add a starter set. Body: `{ "id": "migraine" }`. Questions already on the check-in are left alone. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  if (typeof body.id !== "string") return apiError(400, "Choose a starter set.");
  try {
    const result = await applyCheckInPreset(owner, body.id);
    if (!result.ok) return apiError(400, result.message);
    return await questionsChanged(owner, describePresetResult(result));
  } catch {
    console.error("Unable to add a starter set.");
    return unavailable();
  }
}
