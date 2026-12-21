import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Service tokens and keys are encrypted (AES-256-GCM) before they reach the database.
// The key lives only in DEVICE_SYNC_KEY, so a copy of the database can't be used to
// read anyone's Oura or Garmin account. `context` ties each value to its owner and
// purpose: a value moved to another row won't decrypt.

export const KEY_VERSION = 1;

function key(env: Record<string, string | undefined> = process.env) {
  const bytes = Buffer.from(env.DEVICE_SYNC_KEY ?? "", "base64");
  return bytes.length === 32 ? bytes : null;
}

export const canStoreSecrets = () => key() !== null;

function requireKey() {
  const bytes = key();
  if (!bytes) throw new Error("DEVICE_SYNC_KEY must be 32 random bytes in base64.");
  return bytes;
}

export function encryptSecret(value: string, context: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function decryptSecret(value: Buffer, context: string): string {
  const decipher = createDecipheriv("aes-256-gcm", requireKey(), value.subarray(0, 12), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(value.subarray(12, 28));
  return Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString("utf8");
}
