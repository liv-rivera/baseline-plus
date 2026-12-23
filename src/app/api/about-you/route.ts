import {
  ACTIVITIES,
  CONDITIONS,
  EXERCISE_FREQUENCIES,
  GOALS,
  OTHER_CONDITIONS_MAX,
  parseAboutYouJson,
} from "@/lib/aboutYou";
import { readAboutYou, saveAboutYou } from "@/lib/aboutYouRepository";
import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** The person's About you answers, and the choices each question offers. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    return ok({
      answers: await readAboutYou(owner),
      choices: { conditions: CONDITIONS, goals: GOALS, activities: ACTIVITIES, exerciseFrequency: EXERCISE_FREQUENCIES },
      limits: { otherConditions: OTHER_CONDITIONS_MAX },
    });
  } catch {
    console.error("Unable to read About you answers.");
    return unavailable();
  }
}

/** Save the answers. The body is the whole `answers` object from the GET. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const parsed = parseAboutYouJson(body);
  if ("error" in parsed) return apiError(400, parsed.error);
  try {
    await saveAboutYou(owner, parsed.answers);
    return ok({ message: "Saved.", answers: parsed.answers });
  } catch {
    console.error("Unable to save About you answers.");
    return unavailable();
  }
}
