import { ok, requireOwner, unavailable } from "@/lib/apiSession";
import { getCheckInTime, getFluidUnit, listCheckInFields, recentCheckInTags } from "@/lib/checkIns";
import { FACES, FLUID_RANGES, LIMITS } from "@/lib/checkInValues";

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
