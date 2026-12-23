import { revalidatePath } from "next/cache";
import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import { deletedMessage, deleteAllRecords } from "@/lib/deleteAllData";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Delete every record but keep the account. Body: `{ "confirm": "DELETE" }`, typed by the person. */
export async function DELETE(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  if (body.confirm !== "DELETE") return apiError(400, "Type DELETE to confirm.");
  try {
    const { days } = await deleteAllRecords(owner);
    revalidatePath("/home", "layout");
    return ok({ message: deletedMessage(days) });
  } catch {
    console.error("Unable to delete account records.");
    return apiError(503, "Nothing was deleted. Please try again.");
  }
}
