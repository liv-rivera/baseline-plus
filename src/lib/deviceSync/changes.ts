import "server-only";
import { PROVIDER_NAMES, type SyncProvider } from "./providers";
import { disconnect, listConnections, syncConnection } from "./sync";
import { syncProblem } from "./syncProblem";

// What the website's Connected devices page and the phone app's do with a connection, and what they say about it.

/** Syncs now. A new connection syncs right away, and asking twice in a minute doesn't ask the service again. */
export async function syncNow(owner: string, provider: SyncProvider): Promise<{ ok: boolean; message: string }> {
  const name = PROVIDER_NAMES[provider];
  const result = await syncConnection(owner, provider, { minMinutes: 1 });
  if (result?.error) return { ok: false, message: syncProblem(result.error, name) };
  if (!result) {
    const connected = (await listConnections(owner)).some((connection) => connection.provider === provider);
    return connected
      ? { ok: true, message: `${name} is syncing already, or was synced a moment ago.` }
      : { ok: false, message: `${name} isn't connected any more.` };
  }
  return {
    ok: true,
    message: result.changedDays
      ? `Synced. ${result.changedDays} ${result.changedDays === 1 ? "day was" : "days were"} added or updated.`
      : "Synced. Nothing new since last time.",
  };
}

export async function disconnectDevice(owner: string, provider: SyncProvider): Promise<string> {
  await disconnect(owner, provider);
  return `${PROVIDER_NAMES[provider]} is disconnected. The days it already added are still here.`;
}
