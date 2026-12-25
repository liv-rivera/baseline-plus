"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { refreshAnalysesSoon } from "@/lib/analysis/analysisResults";
import { getRequestSession } from "@/lib/auth-session";
import {
  addCheckInField,
  applyCheckInPreset,
  countFieldAnswers,
  deleteCheckInField,
  listCheckInFields,
  reorderCheckInFields,
  setCheckInFieldRetired,
  setCheckInTime,
  setFluidUnit,
  updateCheckInField,
} from "@/lib/checkIns";
import { describePresetResult } from "@/lib/checkInPresets";
import { CHECK_IN_FIELD_KINDS, CHECK_IN_TIME_SAVED, type CheckInFieldKind, FLUID_UNIT_SAVED, parseGoal } from "@/lib/checkInValues";

export interface ManageState {
  message: string;
  ok: boolean;
}

/** One action for every check-in setting; `op` says which change the form makes. */
export async function manageCheckIn(_: ManageState, form: FormData): Promise<ManageState> {
  const session = await getRequestSession(await headers());
  if (!session || session.user.id !== form.get("owner")) return { ok: false, message: "Sign in again to change settings." };
  const owner = session.user.id;
  const op = String(form.get("op"));
  const fieldId = String(form.get("field") ?? "");
  const done = (message: string): ManageState => {
    revalidatePath("/home", "layout");
    refreshAnalysesSoon(owner);
    return { ok: true, message };
  };
  try {
    switch (op) {
      case "time": {
        const time = form.get("time");
        if (time !== "morning" && time !== "evening") return { ok: false, message: "Choose morning or evening." };
        await setCheckInTime(owner, time);
        return done(CHECK_IN_TIME_SAVED[time]);
      }
      case "fluid-unit": {
        const unit = form.get("fluidUnit");
        if (unit !== "L" && unit !== "oz") return { ok: false, message: "Choose litres or ounces." };
        await setFluidUnit(owner, unit);
        return done(FLUID_UNIT_SAVED[unit]);
      }
      case "labels": {
        const labels = form.getAll("scoreLabel").map(String);
        const result = await updateCheckInField(owner, fieldId, { scoreLabels: labels });
        return result.ok ? done(`Saved the descriptions for ${result.field.label}.`) : { ok: false, message: result.message };
      }
      case "goal": {
        const field = (await listCheckInFields(owner)).find((f) => f.id === fieldId);
        if (!field) return { ok: false, message: "That field no longer exists." };
        const goal = parseGoal(field, form.get("goal"), form.get("unit"));
        if (goal && typeof goal === "object") return { ok: false, message: goal.error };
        const result = await updateCheckInField(owner, fieldId, { goal });
        if (!result.ok) return { ok: false, message: result.message };
        return done(goal === null ? `${field.label} has no daily goal now.` : `Saved the daily goal for ${field.label}.`);
      }
      case "add": {
        const kind = String(form.get("kind")) as CheckInFieldKind;
        if (!CHECK_IN_FIELD_KINDS.includes(kind) || kind === "notes") return { ok: false, message: "Choose a field type." };
        const result = await addCheckInField(owner, {
          label: String(form.get("label") ?? ""),
          kind,
          unit: kind === "number" ? String(form.get("unit") ?? "") || null : null,
        });
        return result.ok ? done(`Added ${result.field.label}.`) : { ok: false, message: result.message };
      }
      case "rename": {
        const result = await updateCheckInField(owner, fieldId, { label: String(form.get("label") ?? "") });
        return result.ok ? done(`Renamed to ${result.field.label}.`) : { ok: false, message: result.message };
      }
      case "up":
      case "down": {
        const ids = (await listCheckInFields(owner)).map((field) => field.id);
        const at = ids.indexOf(fieldId);
        const to = op === "up" ? at - 1 : at + 1;
        if (at < 0 || to < 0 || to >= ids.length) return { ok: false, message: "That field can't move further." };
        [ids[at], ids[to]] = [ids[to], ids[at]];
        return (await reorderCheckInFields(owner, ids)) ? done("Order saved.") : { ok: false, message: "Reload and try again." };
      }
      case "retire":
      case "restore": {
        const result = await setCheckInFieldRetired(owner, fieldId, op === "retire");
        if (!result.ok) return { ok: false, message: result.message };
        return done(op === "retire" ? `${result.field.label} is hidden. Its history is kept.` : `${result.field.label} is back on the form.`);
      }
      case "delete": {
        const days = await countFieldAnswers(owner, fieldId);
        if (form.get("confirm") !== "yes")
          return { ok: false, message: `Tick the box to delete this field and its answers on ${days} ${days === 1 ? "day" : "days"}.` };
        return (await deleteCheckInField(owner, fieldId))
          ? done("Field and its answers deleted.")
          : { ok: false, message: "Energy, Soreness and Notes can be hidden but not deleted." };
      }
      case "preset": {
        const result = await applyCheckInPreset(owner, String(form.get("preset") ?? ""));
        if (!result.ok) return { ok: false, message: result.message };
        return done(describePresetResult(result));
      }
      default:
        return { ok: false, message: "Unknown change." };
    }
  } catch {
    return { ok: false, message: "Could not save. Please try again." };
  }
}
