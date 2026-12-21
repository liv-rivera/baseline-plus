"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getRequestSession } from "@/lib/auth-session";
import { vapidPublicKey } from "@/lib/reminders/push";
import { removeReminder, saveReminder, sendConfirmation } from "@/lib/reminders/reminders";
import { isReminderHour, parseSubscription } from "@/lib/reminders/subscription";

export type ReminderResult = { ok: boolean; message: string };

const signedIn = async (owner: string) => {
  const session = await getRequestSession(await headers());
  return session?.user.id === owner ? session.user.id : null;
};
const SIGN_IN: ReminderResult = { ok: false, message: "Sign in again to change settings." };
const FAILED: ReminderResult = { ok: false, message: "Could not save. Please try again." };

/** Turns the daily reminder on for this browser or changes its hour. The first time, it sends one straight away. */
export async function turnOnReminder(
  owner: string,
  input: { subscription: unknown; hour: number; timeZone: string; first: boolean },
): Promise<ReminderResult> {
  const id = await signedIn(owner);
  if (!id) return SIGN_IN;
  const subscription = parseSubscription(input?.subscription);
  if (!vapidPublicKey() || !subscription) return { ok: false, message: "Reminders don't work in this browser." };
  if (!isReminderHour(input.hour) || typeof input.timeZone !== "string") return { ok: false, message: "Choose a time." };
  try {
    if (!(await saveReminder(id, subscription, input.hour, input.timeZone)))
      return { ok: false, message: "Your device's time zone wasn't recognised. Check it in the device's settings." };
    revalidatePath("/home/settings/check-in");
    if (!input.first) return { ok: true, message: "Saved the new time." };
    return (await sendConfirmation(subscription)) === "sent"
      ? { ok: true, message: "Reminders are on. A test one is on its way to this device now." }
      : { ok: true, message: "Reminders are on, but the test one couldn't be sent. Turn them off and on again if none arrive." };
  } catch {
    return FAILED;
  }
}

export async function turnOffReminder(owner: string, endpoint: string): Promise<ReminderResult> {
  const id = await signedIn(owner);
  if (!id) return SIGN_IN;
  if (typeof endpoint !== "string") return FAILED;
  try {
    await removeReminder(id, endpoint);
    revalidatePath("/home/settings/check-in");
    return { ok: true, message: "Reminders are off on this device." };
  } catch {
    return FAILED;
  }
}
