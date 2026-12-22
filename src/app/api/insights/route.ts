import { newestCheckIn } from "@/lib/analysis/analyses";
import { readAnalyses, readAnalysisInput } from "@/lib/analysis/analysisResults";
import { ok, requireOwner, unavailable } from "@/lib/apiSession";
import { evidenceFor } from "@/lib/research/library";
import { INSIGHT_RULES } from "@/lib/symptomInsights";
import { tracksCrashes } from "@/lib/symptomStatus";
import { RESPONSE_RULES } from "@/lib/trainingResponse";

export const runtime = "nodejs";

/** What the analyses found in someone's own records, for the phone app. The dashboard gets the same from /api/metrics. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    const input = await readAnalysisInput(owner);
    const asOf = newestCheckIn(input);
    return ok({
      asOf,
      ...(await readAnalyses(owner, input)),
      tracksCrashes: asOf !== null && tracksCrashes(input.checkIns, asOf),
      evidence: { afterTraining: evidenceFor("afterTraining"), linesUp: evidenceFor("linesUp") },
      needs: { checkInDays: INSIGHT_RULES.minDays, biggerDays: RESPONSE_RULES.minPairs, sessionsPerGroup: RESPONSE_RULES.minSessions },
    });
  } catch {
    console.error("Unable to read analysis results.");
    return unavailable();
  }
}
