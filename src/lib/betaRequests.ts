import "server-only";

import { isEmailAddress, normalizeEmail } from "@/lib/betaInvites";
import { getDatabasePool } from "@/lib/database";
import { withinRateLimit } from "@/lib/rateLimit";

/** People who asked for beta access on the homepage, waiting for the owner to approve or dismiss them. */

export interface BetaRequest {
  email: string;
  message: string | null;
  hasIphone: boolean;
  createdAt: Date;
  /** The address is already on the invite list. */
  invited: boolean;
  /** Someone already has an account with this address. */
  joined: boolean;
}

/** How many people with iPhones Liv wants before paying for TestFlight (22 Dec 2026). */
export const IPHONE_GOAL = 10;

export const REQUEST_LIMITS = {
  /** Tries from one client address per minute. Better Auth prunes this table after a minute, so a longer window wouldn't hold. */
  perClient: 3,
  windowMs: 60 * 1000,
  /** New requests kept per day from everyone together. Each one emails the owner, and the mail plan has a daily limit. */
  perDay: 30,
  message: 300,
} as const;

export function validateRequestEmail(raw: string): { ok: true; email: string } | { ok: false; message: string } {
  const email = normalizeEmail(raw);
  if (!email) return { ok: false, message: "Enter your email address." };
  if (!isEmailAddress(email)) return { ok: false, message: "That doesn't look like an email address. Check it and try again." };
  return { ok: true, email };
}

/** Saves a request. "existing" means the address had already asked; "full" means today's limit is reached. */
export async function addRequest(email: string, message: string, hasIphone: boolean): Promise<"new" | "existing" | "full"> {
  const address = normalizeEmail(email);
  const db = getDatabasePool();
  const { rowCount } = await db.query(
    `INSERT INTO beta_requests (email, message, has_iphone)
     SELECT $1, $2, $4
      WHERE (SELECT count(*) FROM beta_requests WHERE created_at > now() - interval '1 day') < $3
     ON CONFLICT (email) DO NOTHING`,
    [address, message.trim().slice(0, REQUEST_LIMITS.message) || null, REQUEST_LIMITS.perDay, hasIphone],
  );
  if (rowCount) return "new";
  return (await requestExists(address)) ? "existing" : "full";
}

export async function requestExists(email: string): Promise<boolean> {
  const { rowCount } = await getDatabasePool().query("SELECT 1 FROM beta_requests WHERE email = $1", [normalizeEmail(email)]);
  return (rowCount ?? 0) > 0;
}

/** Turns a request into an invite in one step. Returns false if the request was already answered. */
export async function approveRequest(email: string, approvedBy: string): Promise<boolean> {
  const { rowCount } = await getDatabasePool().query(
    `WITH asked AS (DELETE FROM beta_requests WHERE email = $1 RETURNING email, has_iphone)
     INSERT INTO beta_invites AS i (email, note, invited_by, has_iphone)
     SELECT email, 'Asked on the homepage', $2, has_iphone FROM asked
     ON CONFLICT (email) DO UPDATE SET has_iphone = i.has_iphone OR EXCLUDED.has_iphone`,
    [normalizeEmail(email), approvedBy],
  );
  return (rowCount ?? 0) > 0;
}

/** People with iPhones who asked for access, waiting or approved. Dismissed requests don't count. */
export async function countIphonePeople(): Promise<number> {
  const { rows } = await getDatabasePool().query<{ people: number }>(
    `SELECT count(*)::int AS people FROM (
       SELECT email FROM beta_requests WHERE has_iphone UNION SELECT email FROM beta_invites WHERE has_iphone
     ) AS asked`,
  );
  return rows[0].people;
}

export async function removeRequest(email: string): Promise<void> {
  await getDatabasePool().query("DELETE FROM beta_requests WHERE email = $1", [normalizeEmail(email)]);
}

export async function listRequests(): Promise<BetaRequest[]> {
  const { rows } = await getDatabasePool().query<{
    email: string;
    message: string | null;
    has_iphone: boolean;
    created_at: Date;
    invited: boolean;
    joined: boolean;
  }>(
    `SELECT r.email, r.message, r.has_iphone, r.created_at,
            EXISTS (SELECT 1 FROM beta_invites i WHERE i.email = r.email) AS invited,
            EXISTS (SELECT 1 FROM users u WHERE lower(u.email) = r.email) AS joined
       FROM beta_requests r
      ORDER BY r.created_at, r.email`,
  );
  return rows.map(({ created_at, has_iphone, ...row }) => ({ ...row, createdAt: created_at, hasIphone: has_iphone }));
}

/** Counts this attempt and says whether the client is still under the limit. */
export async function withinRequestLimit(client: string, now = Date.now()): Promise<boolean> {
  return withinRateLimit(`${client}|request-access`, REQUEST_LIMITS.perClient, REQUEST_LIMITS.windowMs, now);
}
