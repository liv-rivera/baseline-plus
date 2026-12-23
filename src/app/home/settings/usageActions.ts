"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getRequestSession } from "@/lib/auth-session";
import { isOwnerEmail } from "@/lib/betaInvites";
import { saveUsageChoice, setCounting } from "@/lib/usageCounts";

export type UsageState = { ok: boolean; message: string };

/** Settings > Data & privacy: turn the signed-in person's own usage counts on or off. */
export async function changeUsageChoice(_: UsageState, form: FormData): Promise<UsageState> {
  const session = await getRequestSession(await headers());
  if (!session || session.user.id !== form.get("owner")) return { ok: false, message: "Sign in again to change settings." };
  const choice = form.get("counts");
  if (choice !== "on" && choice !== "off") return { ok: false, message: "Unknown change." };
  try {
    await saveUsageChoice(session.user.id, choice === "on");
  } catch {
    console.error("Unable to save a usage choice.");
    return { ok: false, message: "Could not save. Please try again." };
  }
  revalidatePath("/home", "layout");
  return choice === "on"
    ? { ok: true, message: "Usage counts are on again, starting from today." }
    : { ok: true, message: "Usage counts are off, and the ones we had for you are deleted." };
}

/** Settings > Beta usage: start or stop counting for everyone. Owner only. */
export async function changeCounting(_: UsageState, form: FormData): Promise<UsageState> {
  const session = await getRequestSession(await headers());
  if (!session?.user.emailVerified || !isOwnerEmail(session.user.email))
    return { ok: false, message: "Only the owner account can change this." };
  const op = form.get("op");
  if (op !== "start" && op !== "stop") return { ok: false, message: "Unknown change." };
  try {
    await setCounting(op === "start");
  } catch {
    console.error("Unable to change usage counting.");
    return { ok: false, message: "Could not save. Please try again." };
  }
  revalidatePath("/home/settings/usage");
  return op === "start" ? { ok: true, message: "Counting has started." } : { ok: true, message: "Counting has stopped." };
}
