import { revalidatePath } from "next/cache";
import { apiError, ok, requireOwner, unavailable } from "@/lib/apiSession";
import { disconnectDevice, syncNow } from "@/lib/deviceSync/changes";
import { isSyncProvider, type SyncProvider } from "@/lib/deviceSync/providers";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ provider: string }> };

/** Sync one connected service now. A sync the service refused is an answer too, with `ok: false` and why. */
export const POST = (request: Request, context: Context) =>
  change(request, context, async (owner, provider) => syncNow(owner, provider));

/** Disconnect it. The days it already added stay. */
export const DELETE = (request: Request, context: Context) =>
  change(request, context, async (owner, provider) => ({ ok: true, message: await disconnectDevice(owner, provider) }));

async function change(
  request: Request,
  context: Context,
  run: (owner: string, provider: SyncProvider) => Promise<{ ok: boolean; message: string }>,
) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const { provider } = await context.params;
  if (!isSyncProvider(provider)) return apiError(404, "Unknown service.");
  try {
    const result = await run(owner, provider);
    revalidatePath("/home", "layout");
    return ok(result);
  } catch {
    console.error("Unable to change a device connection.");
    return unavailable();
  }
}
