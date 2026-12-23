import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { questionsChanged } from "@/lib/checkInQuestions";
import {
  countFieldAnswers,
  deleteCheckInField,
  listCheckInFields,
  setCheckInFieldRetired,
  updateCheckInField,
} from "@/lib/checkIns";
import type { CheckInField } from "@/lib/checkInValues";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

const findField = async (owner: string, id: string): Promise<CheckInField | undefined> =>
  (await listCheckInFields(owner, { includeRetired: true })).find((field) => field.id === id);
const gone = () => apiError(404, "That question no longer exists.");

/** How many days have an answer to it, to show before deleting it. */
export async function GET(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const { id } = await context.params;
  try {
    if (!(await findField(owner, id))) return gone();
    return ok({ answerDays: await countFieldAnswers(owner, id) });
  } catch {
    console.error("Unable to count a check-in question's answers.");
    return unavailable();
  }
}

/**
 * Hide a question, show it again, or edit it. Body: `{ "hidden": true }`, or `label` and `scoreLabels`
 * (a description for each score or face), one or both. Its answers are kept every time.
 */
export async function PUT(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { hidden, label, scoreLabels } = body;
  const edits = label !== undefined || scoreLabels !== undefined;
  if (edits === (hidden !== undefined)) return apiError(400, "Send hidden, or what to edit: label, scoreLabels or both.");
  if (hidden !== undefined && typeof hidden !== "boolean") return apiError(400, "Say whether the question is hidden.");
  if (label !== undefined && typeof label !== "string") return apiError(400, "Give the question a name.");
  if (
    scoreLabels !== undefined &&
    !(Array.isArray(scoreLabels) && scoreLabels.every((text): text is string => typeof text === "string"))
  )
    return apiError(400, "Send the descriptions as a list of texts.");
  const { id } = await context.params;
  try {
    const field = await findField(owner, id);
    if (!field) return gone();
    if (hidden === undefined) {
      if (scoreLabels && !field.scoreLabels) return apiError(400, "That question has no descriptions.");
      const result = await updateCheckInField(owner, id, { label, scoreLabels });
      if (!result.ok) return apiError(400, result.message);
      const { label: name } = result.field;
      if (!scoreLabels) return await questionsChanged(owner, `Renamed to ${name}.`);
      return await questionsChanged(owner, label === undefined ? `Saved the descriptions for ${name}.` : `Saved ${name}.`);
    }
    const result = await setCheckInFieldRetired(owner, id, hidden);
    // The question exists, so the only thing left to refuse is a name that's taken.
    if (!result.ok) return apiError(400, "Another question on your check-in has the same name. Hide that one first.");
    return await questionsChanged(
      owner,
      hidden ? `${result.field.label} is hidden. Its answers are kept.` : `${result.field.label} is back on your check-in.`,
    );
  } catch {
    console.error("Unable to change a check-in question.");
    return unavailable();
  }
}

/** Delete a question with every answer it has. Energy, Soreness and Notes can only be hidden. */
export async function DELETE(request: Request, context: Context) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const { id } = await context.params;
  try {
    const field = await findField(owner, id);
    if (!field) return gone();
    if (!(await deleteCheckInField(owner, id)))
      return apiError(400, "Energy, Soreness and Notes can be hidden but not deleted.");
    return await questionsChanged(owner, `${field.label} and its answers are deleted.`);
  } catch {
    console.error("Unable to delete a check-in question.");
    return unavailable();
  }
}
