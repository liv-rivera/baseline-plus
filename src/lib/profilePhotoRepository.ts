import "server-only";

import { getDatabasePool } from "@/lib/database";
import { photoUrl, type PhotoType } from "@/lib/profilePhoto";

export async function readProfilePhoto(userId: string) {
  const { rows } = await getDatabasePool().query<{ content_type: PhotoType; data: Buffer }>(
    "SELECT content_type, data FROM profile_photos WHERE user_id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

/** Saves the photo and points users.image at it, in one transaction. Returns the new address. */
export async function saveProfilePhoto(userId: string, type: PhotoType, data: Uint8Array) {
  const image = photoUrl(Date.now());
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO profile_photos (user_id, content_type, data, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id) DO UPDATE
         SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = now()`,
      [userId, type, Buffer.from(data)],
    );
    await client.query("UPDATE users SET image = $2, updated_at = now() WHERE id = $1", [userId, image]);
    await client.query("COMMIT");
    return image;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function removeProfilePhoto(userId: string) {
  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM profile_photos WHERE user_id = $1", [userId]);
    await client.query("UPDATE users SET image = NULL, updated_at = now() WHERE id = $1", [userId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
