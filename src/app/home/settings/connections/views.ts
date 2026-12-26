import "server-only";
import type { SyncProvider } from "@/lib/deviceSync/providers";
import { listConnections } from "@/lib/deviceSync/sync";
import type { ConnectionView } from "./ConnectedDevices";

function ago(date: Date) {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  const format = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (minutes < 1) return "just now";
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 60 * 24) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 60 / 24), "day");
}

/** What the pages that show connections need to know about each one, or null when it isn't connected. */
export async function readConnectionViews(owner: string): Promise<Record<SyncProvider, ConnectionView | null>> {
  const connections = await listConnections(owner);
  const view = (provider: SyncProvider): ConnectionView | null => {
    const connection = connections.find((entry) => entry.provider === provider);
    return connection
      ? {
          needsReconnect: connection.status === "reauthorization_required",
          lastSynced: connection.lastSyncedAt ? ago(connection.lastSyncedAt) : null,
          error: connection.lastError,
        }
      : null;
  };
  return { oura: view("oura"), garmin: view("garmin") };
}
