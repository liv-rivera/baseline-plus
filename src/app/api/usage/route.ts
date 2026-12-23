import { apiError, isJsonRequest, NO_STORE, requireOwner } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { countUseSoon } from "@/lib/usageCounts";
import { isPageFeature } from "@/lib/usageFeatures";

export const runtime = "nodejs";

/** A signed-in browser opened a page. Body: `{ "page": "dashboard" | "symptoms" | "journal" }`; anything else is refused. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  if (!isJsonRequest(request)) return apiError(415, "Send the page as JSON.");
  const page = await request.json().then((body: { page?: unknown } | null) => body?.page, () => null);
  if (!isPageFeature(page)) return apiError(400, "Unknown page.");
  countUseSoon(owner, page);
  return new Response(null, { status: 204, headers: NO_STORE });
}
