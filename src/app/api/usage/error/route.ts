import { apiError, isJsonRequest, NO_STORE, requireOwner } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { countError } from "@/lib/usageCounts";
import { errorPlace } from "@/lib/usageFeatures";

export const runtime = "nodejs";

/** A signed-in page crashed in the browser. Only which page is kept: not the error's text and not whose browser it was. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  if (!isJsonRequest(request)) return apiError(415, "Send the page as JSON.");
  const path = await request.json().then((body: { path?: unknown } | null) => body?.path, () => null);
  await countError(errorPlace(path), "Crashed in the browser");
  return new Response(null, { status: 204, headers: NO_STORE });
}
