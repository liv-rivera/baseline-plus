import "server-only";

import { randomUUID } from "node:crypto";
import { getDatabasePool } from "@/lib/database";

/**
 * Counts this attempt and says whether the key is still under the limit. Shares the sign-in
 * throttle's table, so every running copy of the app sees the same count.
 */
export async function withinRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const { rows } = await getDatabasePool().query<{ count: number }>(
    `INSERT INTO auth_rate_limits AS l (id, key, count, last_request) VALUES ($1, $2, 1, $3)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN l.last_request <= $4 THEN 1 ELSE l.count + 1 END,
       last_request = CASE WHEN l.last_request <= $4 THEN $3 ELSE l.last_request END
     RETURNING count`,
    [randomUUID(), key, now, now - windowMs],
  );
  return rows[0].count <= limit;
}
