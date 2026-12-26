import { readAboutYou } from "@/lib/aboutYouRepository";
import { newestCheckIn } from "@/lib/analysis/analyses";
import { readAnalyses, readAnalysisInput } from "@/lib/analysis/analysisResults";
import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { type CoachNotes, conditionNames, NOTE_MAX, parseCoachNotes, recentFlares } from "@/lib/coachNotes";
import { readCoachNotes, saveCoachNotes } from "@/lib/coachNotesRepository";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** The notes, and what could be added to them. Records are only read once the notes are on. */
async function view(owner: string, notes: CoachNotes) {
  if (!notes.on) return { notes, conditions: [], flares: [], asOf: null, maxLength: NOTE_MAX };
  const [about, input] = await Promise.all([readAboutYou(owner), readAnalysisInput(owner)]);
  const { flares } = await readAnalyses(owner, input);
  return {
    notes,
    conditions: conditionNames(about),
    flares: recentFlares(flares, new Date().toISOString().slice(0, 10)),
    asOf: newestCheckIn(input),
    maxLength: NOTE_MAX,
  };
}

/** Notes for a coach or doctor, for the phone app. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    return ok(await view(owner, await readCoachNotes(owner)));
  } catch {
    console.error("Unable to read notes for a coach or doctor.");
    return unavailable();
  }
}

/** Save the notes, or turn them on or off. The body is the whole `notes` object from the GET. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseCoachNotes(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    await saveCoachNotes(owner, parsed.notes);
    return ok({ message: "Saved.", ...(await view(owner, parsed.notes)) });
  } catch {
    console.error("Unable to save notes for a coach or doctor.");
    return unavailable();
  }
}
