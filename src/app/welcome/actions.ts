"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseAboutYou } from "@/lib/aboutYou";
import { saveAboutYou, skipAboutYou } from "@/lib/aboutYouRepository";
import { getRequestSession } from "@/lib/auth-session";
import { applyCheckInPreset, setCheckInTime } from "@/lib/checkIns";
import { findPreset } from "@/lib/checkInPresets";

export interface AboutYouState {
  ok: boolean;
  message: string;
}

const signIn: AboutYouState = { ok: false, message: "Sign in again to save your answers." };
const failed: AboutYouState = { ok: false, message: "Could not save. Please try again." };

async function currentOwner(form: FormData) {
  const session = await getRequestSession(await headers());
  return session && session.user.id === form.get("owner") ? session.user.id : null;
}

/** Saves the answers and sets up the daily check-in. Connecting devices comes last, on its own page. */
export async function finishWelcome(_: AboutYouState, form: FormData): Promise<AboutYouState> {
  const owner = await currentOwner(form);
  if (!owner) return signIn;
  const parsed = parseAboutYou(form);
  if ("error" in parsed) return { ok: false, message: parsed.error };
  const time = form.get("checkInTime");
  const sets = [...new Set(form.getAll("starterSets").map(String))];
  if (!sets.every(findPreset)) return { ok: false, message: "One of the choices has changed. Reload and try again." };
  try {
    // Starter sets skip fields that are already there, so trying again after a failure is safe.
    if (time === "morning" || time === "evening") await setCheckInTime(owner, time);
    for (const set of sets) await applyCheckInPreset(owner, set);
    await saveAboutYou(owner, parsed.answers);
  } catch {
    console.error("Unable to save the sign-up questionnaire.");
    return failed;
  }
  revalidatePath("/home", "layout");
  redirect("/welcome/connect");
}

export async function skipWelcome(_: AboutYouState, form: FormData): Promise<AboutYouState> {
  const owner = await currentOwner(form);
  if (!owner) return signIn;
  try {
    await skipAboutYou(owner);
  } catch {
    console.error("Unable to skip the sign-up questionnaire.");
    return failed;
  }
  revalidatePath("/home", "layout");
  redirect("/home");
}

/** Settings > About you. Only the answers change; check-in fields are managed on their own page. */
export async function updateAboutYou(_: AboutYouState, form: FormData): Promise<AboutYouState> {
  const owner = await currentOwner(form);
  if (!owner) return signIn;
  const parsed = parseAboutYou(form);
  if ("error" in parsed) return { ok: false, message: parsed.error };
  try {
    await saveAboutYou(owner, parsed.answers);
  } catch {
    console.error("Unable to save answers in About you.");
    return failed;
  }
  revalidatePath("/home/settings/about-you");
  return { ok: true, message: "Saved." };
}
