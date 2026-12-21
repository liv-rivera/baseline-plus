import { NextResponse } from "next/server";
import { ok, requireOwner, unavailable } from "@/lib/apiSession";
import { syncUser } from "@/lib/deviceSync/sync";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const maxDuration = 60;

/** Opening the app syncs at most this often. */
const MINUTES_BETWEEN = 60;

/** Brings in anything new from the signed-in person's connected services, if it's been a while. */
export async function POST(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (owner instanceof NextResponse) return owner;
  try {
    return ok({ results: await syncUser(owner, MINUTES_BETWEEN) });
  } catch {
    console.error("Unable to sync connected devices.");
    return unavailable();
  }
}
