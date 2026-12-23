import { revalidatePath } from "next/cache";
import { refreshAnalysesSoon } from "@/lib/analysis/analysisResults";
import { apiError, ok, readJsonObject, requireOwner, unavailable } from "@/lib/apiSession";
import {
  getCheckInTime,
  getFluidUnit,
  listCheckInFields,
  recentCheckInTags,
  setCheckInTime,
  setFluidUnit,
} from "@/lib/checkIns";
import { CHECK_IN_TIME_SAVED, FACES, FLUID_RANGES, FLUID_UNIT_SAVED, LIMITS } from "@/lib/checkInValues";
import { crossSiteResponse, isCrossSiteRequest } from "@/lib/sameOrigin";

export const runtime = "nodejs";

/** Everything the app needs to draw the check-in form: the active fields in order, the settings and recent tags. */
export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  try {
    const [fields, checkInTime, fluidUnit, recentTags] = await Promise.all([
      listCheckInFields(owner),
      getCheckInTime(owner),
      getFluidUnit(owner),
      recentCheckInTags(owner),
    ]);
    return ok({ checkInTime, fluidUnit, fields, recentTags, faces: FACES, fluidRanges: FLUID_RANGES, limits: LIMITS });
  } catch {
    console.error("Unable to read check-in settings.");
    return unavailable();
  }
}

/** Change one setting. Body: `{ "checkInTime": "morning" }` or `{ "fluidUnit": "oz" }`. */
export async function PUT(request: Request) {
  if (isCrossSiteRequest(request)) return crossSiteResponse();
  const owner = await requireOwner(request);
  if (typeof owner !== "string") return owner;
  const body = await readJsonObject(request);
  if (body instanceof Response) return body;
  const { checkInTime, fluidUnit } = body;
  // One at a time, so a failure never leaves half a change behind.
  if ((checkInTime === undefined) === (fluidUnit === undefined)) return apiError(400, "Send one setting to change.");
  if (checkInTime !== undefined && checkInTime !== "morning" && checkInTime !== "evening")
    return apiError(400, "Choose morning or evening.");
  if (fluidUnit !== undefined && fluidUnit !== "L" && fluidUnit !== "oz")
    return apiError(400, "Choose litres or ounces.");
  try {
    let message = "";
    if (checkInTime) {
      await setCheckInTime(owner, checkInTime);
      message = CHECK_IN_TIME_SAVED[checkInTime];
    } else if (fluidUnit) {
      await setFluidUnit(owner, fluidUnit);
      message = FLUID_UNIT_SAVED[fluidUnit];
    }
    revalidatePath("/home", "layout");
    refreshAnalysesSoon(owner);
    return ok({ message, ...(checkInTime ? { checkInTime } : { fluidUnit }) });
  } catch {
    console.error("Unable to save a check-in setting.");
    return unavailable();
  }
}
