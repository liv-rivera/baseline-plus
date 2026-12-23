import { ok, requireOwner } from "@/lib/apiSession";
import { CURRENT_PLAN } from "@/lib/plan";

export const runtime = "nodejs";

/** The signed-in person's plan. Everyone has the same one during the beta. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  return ok({ plan: CURRENT_PLAN });
}
