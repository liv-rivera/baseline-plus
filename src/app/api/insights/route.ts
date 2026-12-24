import { newestCheckIn } from "@/lib/analysis/analyses";
import { readAnalyses, readAnalysisInput } from "@/lib/analysis/analysisResults";
import { ok, requireOwner, unavailable } from "@/lib/apiSession";
import { evidenceFor } from "@/lib/research/library";
import { EARLY_SIGN_RULES, FLARE_RULES } from "@/lib/flares";
import { INSIGHT_RULES } from "@/lib/symptomInsights";
import { tracksCrashes } from "@/lib/symptomStatus";
import { RESPONSE_RULES } from "@/lib/trainingResponse";
import { countUseSoon } from "@/lib/usageCounts";

export const runtime = "nodejs";

/** What the analyses found in someone's own records, for the phone app. The dashboard gets the same from /api/metrics. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    const input = await readAnalysisInput(owner);
    const asOf = newestCheckIn(input);
    // Only the phone app asks for this, on its Symptoms screen.
    countUseSoon(owner, "iphone_app", "symptoms");
    return ok({
      asOf,
      ...(await readAnalyses(owner, input)),
      tracksCrashes: asOf !== null && tracksCrashes(input.checkIns, asOf),
      evidence: { afterTraining: evidenceFor("afterTraining"), linesUp: evidenceFor("linesUp"), flares: evidenceFor("flares"), sameEffort: evidenceFor("sameEffort") },
      needs: { checkInDays: INSIGHT_RULES.minDays, biggerDays: RESPONSE_RULES.minPairs, sessionsPerGroup: RESPONSE_RULES.minSessions, usualDays: FLARE_RULES.minUsual, pastFlares: EARLY_SIGN_RULES.minFlares },
    });
  } catch {
    console.error("Unable to read analysis results.");
    return unavailable();
  }
}
