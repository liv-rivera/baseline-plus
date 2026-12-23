import { ok, requireOwner, unavailable } from "@/lib/apiSession";
import { ouraConfigured } from "@/lib/deviceSync/oura";
import { PROVIDER_NAMES } from "@/lib/deviceSync/providers";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import { listConnections } from "@/lib/deviceSync/sync";
import { syncProblem } from "@/lib/deviceSync/syncProblem";

export const runtime = "nodejs";

/** The services the person has connected, and whether Oura can be. Never any keys or tokens. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    const connections = await listConnections(owner);
    return ok({
      connections: connections.map(({ provider, status, lastSyncedAt, lastError }) => ({
        provider,
        needsReconnect: status === "reauthorization_required",
        lastSyncedAt,
        problem: lastError ? syncProblem(lastError, PROVIDER_NAMES[provider]) : null,
      })),
      ouraAvailable: canStoreSecrets() && ouraConfigured(),
    });
  } catch {
    console.error("Unable to read connected devices.");
    return unavailable();
  }
}
