"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getRequestSession } from "@/lib/auth-session";
import { isOwnerEmail } from "@/lib/betaInvites";
import { isSyncProvider, PROVIDER_NAMES, SyncError } from "@/lib/deviceSync/providers";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import { connectGarmin, disconnect, listConnections, syncConnection } from "@/lib/deviceSync/sync";
import { countUseSoon } from "@/lib/usageCounts";
import { syncProblem } from "./messages";

export type ConnectionState = { ok: boolean; message: string };

/** Connect Garmin, sync now or disconnect. Every change is to the signed-in person's own connections. */
export async function changeConnection(_: ConnectionState, form: FormData): Promise<ConnectionState> {
  const session = await getRequestSession(await headers());
  if (!session || session.user.id !== form.get("owner"))
    return { ok: false, message: "Sign in again and reopen settings." };
  const owner = session.user.id;
  const provider = form.get("provider");
  if (!isSyncProvider(provider)) return { ok: false, message: "Unknown service." };
  const name = PROVIDER_NAMES[provider];
  try {
    if (form.get("op") === "connect" && provider === "garmin") {
      // Garmin's terms only allow a personal key in a tool its owner runs.
      if (!session.user.emailVerified || !isOwnerEmail(session.user.email))
        return { ok: false, message: "Only the owner account can connect Garmin." };
      if (!canStoreSecrets()) return { ok: false, message: "This site isn't set up to store keys yet." };
      const key = String(form.get("key") ?? "").trim();
      if (!key || key.length > 4096 || !/^[\x21-\x7e]+$/.test(key))
        return { ok: false, message: "Paste the whole key from Garmin Connect." };
      try {
        await connectGarmin(owner, key);
        countUseSoon(owner, "import");
      } catch (error) {
        if (!(error instanceof SyncError)) throw error;
        return {
          ok: false,
          message:
            error.code === "reauthorize" || error.code === "no_access"
              ? "Garmin didn't accept that key. Check that you copied all of it and that it hasn't expired."
              : syncProblem(error.code, name),
        };
      }
    } else if (form.get("op") === "disconnect") {
      await disconnect(owner, provider);
      revalidatePath("/home/settings/connections");
      return { ok: true, message: `${name} is disconnected. The days it already added are still here.` };
    } else if (form.get("op") !== "sync") return { ok: false, message: "Unknown change." };

    // A new connection syncs right away. Pressing Sync now twice in a minute doesn't ask again.
    const result = await syncConnection(owner, provider, { minMinutes: 1 });
    revalidatePath("/home", "layout");
    if (result?.error) return { ok: false, message: syncProblem(result.error, name) };
    if (!result) {
      const connected = (await listConnections(owner)).some((connection) => connection.provider === provider);
      return connected
        ? { ok: true, message: `${name} is syncing already, or was synced a moment ago.` }
        : { ok: false, message: `${name} isn't connected any more. Reload the page.` };
    }
    return {
      ok: true,
      message: result.changedDays
        ? `Synced. ${result.changedDays} ${result.changedDays === 1 ? "day was" : "days were"} added or updated.`
        : "Synced. Nothing new since last time.",
    };
  } catch {
    console.error("Unable to change a device connection.");
    return { ok: false, message: "That didn't work. Please try again." };
  }
}
