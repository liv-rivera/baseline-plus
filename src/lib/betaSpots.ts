import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { ownerEmail } from "@/lib/betaInvites";
import { getDatabasePool } from "@/lib/database";

/** How many testers the beta takes before the homepage form becomes a waitlist (Liv, 22 Dec 2026). */
export const TESTER_LIMIT = 20;

const DEMO_EMAIL = "demo@baseline.example";
const TAG = "beta-spots";

/** People who created an account and confirmed their email. The owner and the demo account aren't testers. */
export async function countTesters(): Promise<number> {
  const { rows } = await getDatabasePool().query<{ testers: number }>(
    "SELECT count(*)::int AS testers FROM users WHERE email_verified AND lower(email) <> ALL($1::text[])",
    [[DEMO_EMAIL, ownerEmail() ?? ""]],
  );
  return rows[0].testers;
}

// Every homepage visit asks this, so it's cached to let the database sleep between visits.
const cachedCount = unstable_cache(countTesters, ["beta-testers"], { tags: [TAG], revalidate: 3600 });

async function isFull(count: () => Promise<number>): Promise<boolean> {
  try {
    return (await count()) >= TESTER_LIMIT;
  } catch {
    console.error("Unable to count beta testers.");
    return false;
  }
}

/** Whether new requests join the waitlist. False when the count can't be read, so the form still works. */
export const isBetaFull = () => isFull(countTesters);

/** The same answer for the public homepage, up to an hour old unless `refreshBetaSpots` ran. */
export const isBetaFullForVisitors = () => isFull(cachedCount);

/** Call when someone becomes a tester or closes their account. */
export function refreshBetaSpots(): void {
  try {
    revalidateTag(TAG, { expire: 0 });
  } catch {
    // Outside a request there's no cache to clear, and this must never fail a sign-up.
  }
}
