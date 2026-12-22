import "server-only";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "@/lib/database";
import type { ImportedDay } from "@/lib/fileImports/types";
import { saveImportedWorkouts } from "@/lib/importedDetails";
import { saveVitals } from "@/lib/vitalsRepository";
import type { DayVitals, ImportedWorkout } from "@/types/metrics";
import { saveSyncedDays } from "./syncedDays";

// Apple Health has no server to ask, so the phone app reads it and sends the days here.
// The connection row holds no keys. It says the person wants the sync: "Delete all data"
// removes it like the others, and a phone that sends days afterwards is turned away.

export async function connectAppleHealth(owner: string) {
  await getDatabasePool().query(
    `INSERT INTO provider_connections (id, user_id, provider, provider_user_id, status, connected_at)
     VALUES ($1, $2, 'apple_health', 'primary', 'connected', now())
     ON CONFLICT (user_id, provider) DO NOTHING`,
    [randomUUID(), owner],
  );
}

/** Stops the sync. Days already saved stay. */
export async function disconnectAppleHealth(owner: string) {
  await getDatabasePool().query("DELETE FROM provider_connections WHERE user_id = $1 AND provider = 'apple_health'", [owner]);
}

export type AppleHealthBatch = { days: ImportedDay[]; vitals: DayVitals[]; workouts: ImportedWorkout[] };

/** Saves what the phone sent, all or nothing. Returns null when Apple Health isn't connected. */
export async function saveAppleHealth(owner: string, { days, vitals, workouts }: AppleHealthBatch) {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const connection = await client.query(
      `UPDATE provider_connections SET last_successful_sync_at = now(), updated_at = now()
        WHERE user_id = $1 AND provider = 'apple_health' AND status = 'connected'`,
      [owner],
    );
    if (!connection.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }
    const changedDays = await saveSyncedDays(client, owner, "apple_health", days);
    await saveVitals(owner, vitals, "apple_health", { db: client, keepOtherSources: true });
    await saveImportedWorkouts(owner, workouts, client);
    await client.query("COMMIT");
    return { changedDays };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
