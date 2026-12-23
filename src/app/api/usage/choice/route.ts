import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { readUsageChoice, saveUsageChoice } from "@/lib/usageCounts";
import { usageChoiceMessage } from "@/lib/usageFeatures";

export const runtime = "nodejs";

/** Whether the person allows usage counts. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    return ok({ on: await readUsageChoice(owner) });
  } catch {
    console.error("Unable to read a usage choice.");
    return unavailable();
  }
}

/** Turn usage counts on or off. Body: `{ "on": false }`. Off also deletes the ones already kept. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { on } = body;
  if (typeof on !== "boolean") return apiError(400, "Say whether usage counts are on.");
  try {
    await saveUsageChoice(owner, on);
    return ok({ on, message: usageChoiceMessage(on) });
  } catch {
    console.error("Unable to save a usage choice.");
    return unavailable();
  }
}
