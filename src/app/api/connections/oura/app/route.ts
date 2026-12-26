import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { authorizeUrl, exchangeCode, ouraConfigured } from "@/lib/deviceSync/oura";
import { finishFlow, redirectUri, startFlow } from "@/lib/deviceSync/ouraFlow";
import { SyncError } from "@/lib/deviceSync/providers";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import { connectOura } from "@/lib/deviceSync/sync";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { countUseSoon } from "@/lib/usageCounts";

// Connecting Oura from the phone app. Oura's page opens in the system's log-in window, which
// isn't signed in to Baseline+, so the app holds on to the encrypted flow that the website keeps
// in a cookie, and hands it back with Oura's answer.

/** Where to approve the connection, and the flow to send back afterwards. Nothing is saved yet. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  if (!ouraConfigured() || !canStoreSecrets()) return apiError(409, "Oura isn't available yet.");
  const { state, verifier, cookie } = startFlow(owner, "app");
  return ok({ url: authorizeUrl(redirectUri(), state, verifier), flow: cookie });
}

/** Finishes connecting with what Oura sent back. The app then runs the first sync. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { flow, state, code } = body;
  if (typeof flow !== "string" || typeof state !== "string" || typeof code !== "string" || !code)
    return apiError(400, "Oura's answer is incomplete. Please try again.");
  const verifier = finishFlow(flow, state, owner);
  if (!verifier) return apiError(400, "That took too long. Try connecting Oura again.");
  try {
    await connectOura(owner, await exchangeCode(code, redirectUri(), verifier));
  } catch (error) {
    console.error("Unable to finish connecting Oura.");
    return error instanceof SyncError ? apiError(502, "Oura couldn't be connected. Please try again.") : unavailable();
  }
  countUseSoon(owner, "import");
  return ok({ connected: true });
}
