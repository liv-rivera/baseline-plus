import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { appBaseUrl } from "@/lib/appUrl";
import type { PushSubscriptionInput } from "./subscription";

/** The public half of the push key pair, or null when reminders aren't set up on this server. */
export const vapidPublicKey = () =>
  process.env.VAPID_PRIVATE_KEY ? (process.env.VAPID_PUBLIC_KEY || null) : null;

export type PushMessage = { title: string; body: string };

// Held for this long if the phone is off. A reminder that lands the next morning is worse than none.
const HOLD_SECONDS = 3 * 60 * 60;

/** Sends one message. "gone" means the browser turned notifications off, so the subscription can be deleted. */
export async function sendPush(subscription: PushSubscriptionInput, message: PushMessage): Promise<"sent" | "gone" | "failed"> {
  const publicKey = vapidPublicKey();
  const subject = appBaseUrl();
  if (!publicKey || !subject) return "failed";
  try {
    await sendNotification(subscription, JSON.stringify(message), {
      // Push services want a way to reach whoever sends. They get the site's address, not an email.
      vapidDetails: { subject, publicKey, privateKey: process.env.VAPID_PRIVATE_KEY! },
      TTL: HOLD_SECONDS,
      timeout: 10_000,
    });
    return "sent";
  } catch (error) {
    return error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410) ? "gone" : "failed";
  }
}
