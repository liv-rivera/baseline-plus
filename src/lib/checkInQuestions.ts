import "server-only";
import { revalidatePath } from "next/cache";
import { refreshAnalysesSoon } from "./analysis/analysisResults";
import { ok } from "./apiSession";
import { CHECK_IN_PRESETS, missingPresetFields } from "./checkInPresets";
import { listCheckInFields } from "./checkIns";
import { FACES, LIMITS } from "./checkInValues";

/** Everything the app's "Check-in questions" screen shows. */
export async function readCheckInQuestions(owner: string) {
  const all = await listCheckInFields(owner, { includeRetired: true });
  const fields = all.filter((field) => !field.retired);
  const labels = fields.map((field) => field.label);
  return {
    fields,
    hidden: all.filter((field) => field.retired),
    /** Only sets with something left to add, and what each one would add. */
    starterSets: CHECK_IN_PRESETS.map((preset) => ({
      id: preset.id,
      name: preset.name,
      description: preset.description,
      adds: missingPresetFields(preset, labels).map((field) => field.label),
    })).filter((set) => set.adds.length > 0),
    faces: FACES,
    limits: { label: LIMITS.label, scoreLabel: LIMITS.scoreLabel, unit: LIMITS.unit },
  };
}

/** The answer to every change: what happened in words, and the screen's new contents. */
export async function questionsChanged(owner: string, message: string, status = 200) {
  revalidatePath("/home", "layout");
  refreshAnalysesSoon(owner);
  return ok({ message, ...(await readCheckInQuestions(owner)) }, status);
}
