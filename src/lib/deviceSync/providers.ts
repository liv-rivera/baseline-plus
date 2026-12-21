/** Services Baseline+ can sync from by itself. */
export const SYNC_PROVIDERS = ["oura", "garmin"] as const;
export type SyncProvider = (typeof SYNC_PROVIDERS)[number];
export const isSyncProvider = (value: unknown): value is SyncProvider =>
  SYNC_PROVIDERS.includes(value as SyncProvider);
export const PROVIDER_NAMES: Record<SyncProvider, string> = { oura: "Oura", garmin: "Garmin" };

/**
 * Why a sync failed, stored as last_error_code and explained on the settings page.
 * reauthorize: the saved sign-in or key no longer works, so the person has to connect again.
 */
export type SyncErrorCode = "reauthorize" | "no_access" | "rate_limited" | "unavailable";

/** Never put response bodies or tokens in the message: it can reach the server log. */
export class SyncError extends Error {
  constructor(readonly code: SyncErrorCode) {
    super(`Device sync failed: ${code}`);
    this.name = "SyncError";
  }
}

/** A calendar date some days before or after another. */
export function shiftDate(date: string, days: number) {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** Sends a request to a service and turns every failure into a SyncError. */
export async function requestService(url: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new SyncError("unavailable");
  }
  if (response.ok) return response;
  if (response.status === 401) throw new SyncError("reauthorize");
  if (response.status === 403) throw new SyncError("no_access");
  if (response.status === 429) throw new SyncError("rate_limited");
  throw new SyncError("unavailable");
}

export async function readJson(response: Response): Promise<unknown> {
  // Garmin answers "nothing recorded" with an empty body.
  try {
    const text = await response.text();
    return text.trim() ? JSON.parse(text) : null;
  } catch {
    throw new SyncError("unavailable");
  }
}
