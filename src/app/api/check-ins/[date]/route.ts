import { revalidatePath } from "next/cache";
import { refreshAnalysesSoon } from "@/lib/analysis/analysisResults";
import { apiError, isJsonRequest, ok, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";
import { clearCheckIn, listCheckInFields, readCheckIn, saveCheckIn } from "@/lib/checkIns";
import { buildPrompts, isPromptDate } from "@/lib/checkInPrompts";
import { validDay } from "@/lib/journal";
import { readPromptHistory } from "@/lib/promptHistory";
import { countUseSoon } from "@/lib/usageCounts";

export const runtime = "nodejs";

const MAX_BYTES = 64 * 1024;
const MAX_ANSWERS = 200;

type Context = { params: Promise<{ date: string }> };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

async function ownerAndDay(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const { date } = await context.params;
  if (!validDay(date)) return apiError(400, "Use a real calendar date in YYYY-MM-DD format.");
  return { owner, date };
}

/** The saved check-in for a day (null when there isn't one), with any questions for it. */
export async function GET(request: Request, context: Context) {
  const target = await ownerAndDay(request, context);
  if (target instanceof Response) return target;
  const { owner, date } = target;
  try {
    const [checkIn, fields] = await Promise.all([readCheckIn(owner, date), listCheckInFields(owner)]);
    // Same rule as the web form: questions only while the day is fresh.
    const prompts = isPromptDate(date, new Date()) ? buildPrompts(date, await readPromptHistory(owner, date), fields) : [];
    return ok({ date, checkIn, prompts });
  } catch {
    console.error("Unable to read a check-in.");
    return unavailable();
  }
}

/**
 * Save a day. Body: `{ "answers": { "<field id>": value }, "revision"?: "..." }`.
 * Leave `revision` out for a new day; send the one you read to edit. A field sent as null or ""
 * clears that answer, and a field left out is not touched (same rules as the web form).
 */
export async function PUT(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const target = await ownerAndDay(request, context);
  if (target instanceof Response) return target;
  const { owner, date } = target;
  if (!isJsonRequest(request)) return apiError(415, "Send the check-in as JSON.");

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) return apiError(413, "That check-in is too large.");
    body = JSON.parse(text);
  } catch {
    return apiError(400, "The check-in is not valid JSON.");
  }
  if (!isObject(body) || !isObject(body.answers)) return apiError(400, "Send the answers as an object keyed by field id.");
  if (Object.keys(body.answers).length > MAX_ANSWERS) return apiError(400, "Too many answers.");
  if (body.revision !== undefined && body.revision !== null && (typeof body.revision !== "string" || !body.revision))
    return apiError(400, "revision must be the text you received when you read the check-in.");
  const revision = typeof body.revision === "string" ? body.revision : undefined;

  try {
    const result = await saveCheckIn(owner, date, body.answers, revision);
    if (!result.ok) return apiError(result.conflict ? 409 : 400, result.message);
    revalidatePath("/home", "layout");
    refreshAnalysesSoon(owner);
    countUseSoon(owner, "check_in");
    return ok({ date, revision: result.revision }, revision ? 200 : 201);
  } catch {
    console.error("Unable to save a check-in.");
    return unavailable();
  }
}

/** Remove a day's check-in. Needs `?revision=` from the last read, so an edit made elsewhere isn't lost. */
export async function DELETE(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const target = await ownerAndDay(request, context);
  if (target instanceof Response) return target;
  const { owner, date } = target;
  const revision = new URL(request.url).searchParams.get("revision");
  if (!revision) return apiError(400, "Send the revision of the check-in you are clearing.");
  try {
    if (!(await clearCheckIn(owner, date, revision)))
      return apiError(409, "This check-in changed or was already cleared. Reload before clearing.");
    revalidatePath("/home", "layout");
    refreshAnalysesSoon(owner);
    return ok({ date, cleared: true });
  } catch {
    console.error("Unable to clear a check-in.");
    return unavailable();
  }
}
