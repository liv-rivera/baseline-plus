import "server-only";
import { createHash } from "node:crypto";
import { collectOura } from "@/lib/fileImports/oura";
import type { ImportSummary } from "@/lib/fileImports/types";
import { readJson, requestService, shiftDate, SyncError } from "./providers";

// Oura API v2 (https://cloud.ouraring.com/docs/authentication). The API uses the same
// field names as Oura's export files, so the export reader does the counting.

const AUTHORIZE_URL = "https://cloud.ouraring.com/oauth/authorize";
const TOKEN_URL = "https://api.ouraring.com/oauth/token";
const REVOKE_URL = "https://api.ouraring.com/oauth/revoke";
const DATA_URL = "https://api.ouraring.com/v2/usercollection";
/** daily: sleep and activity. session: breathing and meditation. Nothing else is asked for. */
const SCOPES = "daily session";
// Oura refuses requests without a User-Agent.
const HEADERS = { Accept: "application/json", "User-Agent": "baseline-plus" };
const MAX_PAGES = 20;

export type OuraTokens = { accessToken: string; refreshToken: string; expiresAt: Date };

function credentials() {
  const id = process.env.OURA_CLIENT_ID;
  const secret = process.env.OURA_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}
export const ouraConfigured = () => credentials() !== null;

export function authorizeUrl(redirectUri: string, state: string, verifier: string) {
  const client = credentials();
  if (!client) throw new Error("Oura isn't configured.");
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: client.id,
    redirect_uri: redirectUri,
    scope: SCOPES,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return url.href;
}

async function requestTokens(fields: Record<string, string>): Promise<OuraTokens> {
  const client = credentials();
  if (!client) throw new SyncError("unavailable");
  let response: Response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ ...fields, client_id: client.id, client_secret: client.secret }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SyncError("unavailable");
  }
  if (!response.ok) {
    const { error } = ((await response.json().catch(() => null)) ?? {}) as { error?: unknown };
    // Only a rejected code or refresh token needs the person. A wrong client secret
    // is the site's problem, and connecting again wouldn't fix it.
    throw new SyncError(error === "invalid_grant" ? "reauthorize" : response.status === 429 ? "rate_limited" : "unavailable");
  }
  const body = (await readJson(response)) as Record<string, unknown> | null;
  if (typeof body?.access_token !== "string" || typeof body.refresh_token !== "string") throw new SyncError("unavailable");
  const seconds = typeof body.expires_in === "number" && body.expires_in > 0 ? body.expires_in : 3600;
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: new Date(Date.now() + seconds * 1000),
  };
}

export const exchangeCode = (code: string, redirectUri: string, verifier: string) =>
  requestTokens({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier });

/** Oura's refresh tokens work once. The caller must save the new pair before using it. */
export const refreshTokens = (refreshToken: string) =>
  requestTokens({ grant_type: "refresh_token", refresh_token: refreshToken });

/** Best effort: disconnecting always removes our copy, whether or not Oura answers. */
export async function revokeOura(accessToken: string) {
  await requestService(`${REVOKE_URL}?${new URLSearchParams({ access_token: accessToken })}`, {
    method: "POST",
    headers: HEADERS,
  }).catch(() => {});
}

async function fetchRows(name: string, accessToken: string, start: string, end: string): Promise<unknown[]> {
  const rows: unknown[] = [];
  let next: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({ start_date: start, end_date: end, ...(next && { next_token: next }) });
    const body = (await readJson(
      await requestService(`${DATA_URL}/${name}?${query}`, { headers: { ...HEADERS, Authorization: `Bearer ${accessToken}` } }),
    )) as { data?: unknown; next_token?: unknown } | null;
    if (!Array.isArray(body?.data)) throw new SyncError("unavailable");
    rows.push(...body.data);
    next = typeof body.next_token === "string" && body.next_token ? body.next_token : null;
    if (!next) return rows;
  }
  throw new SyncError("unavailable");
}

/** Reads the days from start to end, both included. */
export async function fetchOura(accessToken: string, start: string, end: string): Promise<ImportSummary> {
  // The sleep list leaves out the last day asked for, and can miss the first, so ask one wider.
  const range = [accessToken, shiftDate(start, -1), shiftDate(end, 1)] as const;
  const results = await Promise.all(
    ([["daily_activity", "dailyactivity.json"], ["sleep", "sleepmodel.json"], ["session", "session.json"]] as const).map(
      async ([name, path]) => {
        try {
          return { path, text: JSON.stringify(await fetchRows(name, ...range)) };
        } catch (error) {
          // People can leave out a kind of data when they connect. The rest still syncs.
          if (error instanceof SyncError && error.code === "no_access") return null;
          throw error;
        }
      },
    ),
  );
  const files = results.filter((file) => file !== null);
  if (!files.length) throw new SyncError("no_access");
  const summary = collectOura(files);
  const inside = ({ date }: { date: string }) => date >= start && date <= end;
  return { ...summary, days: summary.days.filter(inside), vitals: summary.vitals.filter(inside) };
}
