import "server-only";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "@/lib/database";
import type { ImportSummary } from "@/lib/fileImports/types";
import { saveVitals } from "@/lib/vitalsRepository";
import { fetchGarmin, garminToken } from "./garmin";
import { fetchOura, refreshTokens, revokeOura, type OuraTokens } from "./oura";
import { shiftDate, SyncError, type SyncErrorCode, type SyncProvider } from "./providers";
import { decryptSecret, encryptSecret, KEY_VERSION } from "./secrets";
import { saveSyncedDays } from "./syncedDays";

/** How far back the first sync goes. Older days can come from an export file. */
export const FIRST_SYNC_DAYS = 90;
/** Later syncs re-read a week, since rings and watches can upload late and sleep gets revised. */
const OVERLAP_DAYS = 7;

export type Connection = {
  provider: SyncProvider;
  status: "connected" | "reauthorization_required";
  lastSyncedAt: Date | null;
  lastError: SyncErrorCode | null;
};

const context = (userId: string, provider: SyncProvider, kind: "access" | "refresh") => `${userId}:${provider}:${kind}`;

export async function listConnections(userId: string): Promise<Connection[]> {
  const { rows } = await getDatabasePool().query<Connection>(
    `SELECT provider, status, last_successful_sync_at AS "lastSyncedAt", last_error_code AS "lastError"
       FROM provider_connections
      WHERE user_id = $1 AND provider IN ('oura', 'garmin') AND status IN ('connected', 'reauthorization_required')`,
    [userId],
  );
  return rows;
}

async function saveConnection(
  userId: string,
  provider: SyncProvider,
  secrets: { access: string | null; refresh: string; expiresAt: Date | null },
) {
  await getDatabasePool().query(
    `INSERT INTO provider_connections (id, user_id, provider, provider_user_id, status, access_token_ciphertext,
        refresh_token_ciphertext, token_expires_at, encryption_key_version, connected_at)
     VALUES ($1, $2, $3, 'primary', 'connected', $4, $5, $6, $7, now())
     ON CONFLICT (user_id, provider) DO UPDATE SET status = 'connected',
        access_token_ciphertext = EXCLUDED.access_token_ciphertext, refresh_token_ciphertext = EXCLUDED.refresh_token_ciphertext,
        token_expires_at = EXCLUDED.token_expires_at, encryption_key_version = EXCLUDED.encryption_key_version,
        connected_at = now(), last_error_code = NULL, last_error_at = NULL, sync_started_at = NULL,
        sync_lease_until = NULL, updated_at = now()`,
    [
      randomUUID(),
      userId,
      provider,
      secrets.access === null ? null : encryptSecret(secrets.access, context(userId, provider, "access")),
      encryptSecret(secrets.refresh, context(userId, provider, "refresh")),
      secrets.expiresAt,
      KEY_VERSION,
    ],
  );
}

export const connectOura = (userId: string, tokens: OuraTokens) =>
  saveConnection(userId, "oura", { access: tokens.accessToken, refresh: tokens.refreshToken, expiresAt: tokens.expiresAt });

/** Checks the key with Garmin first, so a mistyped one is caught straight away. */
export async function connectGarmin(userId: string, apiKey: string) {
  await garminToken(apiKey);
  await saveConnection(userId, "garmin", { access: null, refresh: apiKey, expiresAt: null });
}

/** Removes the connection and its keys. Days already saved stay. */
export async function disconnect(userId: string, provider: SyncProvider) {
  const { rows } = await getDatabasePool().query<{ access: Buffer | null }>(
    `DELETE FROM provider_connections WHERE user_id = $1 AND provider = $2 RETURNING access_token_ciphertext AS access`,
    [userId, provider],
  );
  if (provider !== "oura" || !rows[0]?.access) return;
  let token: string;
  try {
    token = decryptSecret(rows[0].access, context(userId, provider, "access"));
  } catch {
    return; // Stored under a key this site no longer has.
  }
  await revokeOura(token);
}

type Claimed = {
  id: string;
  access: Buffer | null;
  refresh: Buffer;
  expires_at: Date | null;
  last_success: Date | null;
  lease: string;
};

/** Takes the connection for a few minutes, or returns null when it's busy, not due or not connected. */
async function claim(userId: string, provider: SyncProvider, minMinutes: number): Promise<Claimed | null> {
  const { rows } = await getDatabasePool().query<Claimed>(
    `UPDATE provider_connections SET sync_started_at = now(), sync_lease_until = now() + interval '5 minutes'
      WHERE user_id = $1 AND provider = $2 AND status = 'connected'
        AND (sync_lease_until IS NULL OR sync_lease_until < now())
        AND (sync_started_at IS NULL OR sync_started_at <= now() - make_interval(mins => $3))
      RETURNING id, access_token_ciphertext AS access, refresh_token_ciphertext AS refresh, token_expires_at AS expires_at,
        last_successful_sync_at AS last_success, sync_lease_until::text AS lease`,
    [userId, provider, minMinutes],
  );
  return rows[0] ?? null;
}

async function renewOura(userId: string, claimed: Claimed): Promise<string> {
  const tokens = await refreshTokens(decryptSecret(claimed.refresh, context(userId, "oura", "refresh")));
  claimed.refresh = encryptSecret(tokens.refreshToken, context(userId, "oura", "refresh"));
  // Saved before it's used: the old refresh token is already spent. The lease check keeps
  // this from overwriting a connection the person made again in the meantime.
  await getDatabasePool().query(
    `UPDATE provider_connections SET access_token_ciphertext = $2, refresh_token_ciphertext = $3, token_expires_at = $4,
        encryption_key_version = $5, updated_at = now() WHERE id = $1 AND sync_lease_until = $6::timestamptz`,
    [
      claimed.id,
      encryptSecret(tokens.accessToken, context(userId, "oura", "access")),
      claimed.refresh,
      tokens.expiresAt,
      KEY_VERSION,
      claimed.lease,
    ],
  );
  return tokens.accessToken;
}

async function fetchDays(userId: string, provider: SyncProvider, claimed: Claimed, start: string, end: string): Promise<ImportSummary> {
  if (provider === "garmin")
    return fetchGarmin(await garminToken(decryptSecret(claimed.refresh, context(userId, provider, "refresh"))), start, end);
  const fresh = claimed.access && claimed.expires_at && claimed.expires_at.getTime() > Date.now() + 5 * 60_000;
  if (!fresh) return fetchOura(await renewOura(userId, claimed), start, end);
  try {
    return await fetchOura(decryptSecret(claimed.access!, context(userId, provider, "access")), start, end);
  } catch (error) {
    if (!(error instanceof SyncError) || error.code !== "reauthorize") throw error;
    return fetchOura(await renewOura(userId, claimed), start, end);
  }
}

export type SyncResult = { provider: SyncProvider; changedDays: number; error: SyncErrorCode | null };

/** Syncs one connection. Returns null when there was nothing to do. */
export async function syncConnection(
  userId: string,
  provider: SyncProvider,
  { minMinutes = 0, now = new Date() }: { minMinutes?: number; now?: Date } = {},
): Promise<SyncResult | null> {
  const claimed = await claim(userId, provider, minMinutes);
  if (!claimed) return null;
  const pool = getDatabasePool();
  try {
    const today = now.toISOString().slice(0, 10);
    const since = claimed.last_success ? shiftDate(claimed.last_success.toISOString().slice(0, 10), -OVERLAP_DAYS) : "";
    const earliest = shiftDate(today, -(FIRST_SYNC_DAYS - 1));
    // Up to tomorrow in UTC, which is already today in the easternmost time zones.
    const summary = await fetchDays(userId, provider, claimed, since > earliest ? since : earliest, shiftDate(today, 1));

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Nothing is saved if the person disconnected, connected again or deleted their data meanwhile.
      const still = await client.query(
        "SELECT 1 FROM provider_connections WHERE id = $1 AND sync_lease_until = $2::timestamptz FOR UPDATE",
        [claimed.id, claimed.lease],
      );
      if (!still.rowCount) {
        await client.query("ROLLBACK");
        return null;
      }
      const changedDays = await saveSyncedDays(client, userId, provider, summary.days);
      await saveVitals(userId, summary.vitals, provider, { db: client, keepOtherSources: true });
      await client.query(
        `UPDATE provider_connections SET last_successful_sync_at = $2, last_error_code = NULL, last_error_at = NULL,
            sync_lease_until = NULL, updated_at = now() WHERE id = $1`,
        [claimed.id, now],
      );
      await client.query("COMMIT");
      return { provider, changedDays, error: null };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    const code = error instanceof SyncError ? error.code : "unavailable";
    if (!(error instanceof SyncError)) console.error("Unable to finish a device sync.");
    await pool.query(
      `UPDATE provider_connections SET status = CASE WHEN $2 = 'reauthorize' THEN 'reauthorization_required' ELSE status END,
          last_error_code = $2, last_error_at = now(), sync_lease_until = NULL, updated_at = now()
        WHERE id = $1 AND sync_lease_until = $3::timestamptz`,
      [claimed.id, code, claimed.lease],
    );
    return { provider, changedDays: 0, error: code };
  }
}

export async function syncUser(userId: string, minMinutes: number): Promise<SyncResult[]> {
  const connections = (await listConnections(userId)).filter((connection) => connection.status === "connected");
  // One at a time, in a fixed order, so the same service wins every time two report the same day.
  const results: SyncResult[] = [];
  for (const { provider } of connections.sort((a, b) => b.provider.localeCompare(a.provider))) {
    const result = await syncConnection(userId, provider, { minMinutes });
    if (result) results.push(result);
  }
  return results;
}

/** The daily run. Longest-waiting connections go first; whatever doesn't fit in the time waits for the next run. */
export async function syncEveryone(budgetMs: number) {
  const deadline = Date.now() + budgetMs;
  const { rows } = await getDatabasePool().query<{ user_id: string; provider: SyncProvider }>(
    `SELECT user_id, provider FROM provider_connections WHERE status = 'connected' AND provider IN ('oura', 'garmin')
      ORDER BY sync_started_at NULLS FIRST, provider DESC`,
  );
  let synced = 0;
  let failed = 0;
  let waiting = rows.length;
  for (const row of rows) {
    if (Date.now() > deadline) break;
    waiting--;
    const result = await syncConnection(row.user_id, row.provider, { minMinutes: 30 });
    if (result?.error) failed++;
    else if (result) synced++;
  }
  return { synced, failed, waiting };
}
