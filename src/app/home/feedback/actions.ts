"use server";

import { headers } from "next/headers";
import { getRequestSession } from "@/lib/auth-session";
import { deliver } from "@/lib/accountEmail";
import { ownerEmail } from "@/lib/betaInvites";
import { withinRateLimit } from "@/lib/rateLimit";
import { feedbackPage } from "./feedbackPage";

export interface FeedbackState {
  ok: boolean;
  error: string;
  /** What the person typed, so a problem doesn't clear the form. */
  message: string;
}

const MAX_LENGTH = 4000;

/**
 * Emails a signed-in person's feedback to the owner's own address, with replies going to the
 * person. Nothing is saved, so a failed send has to say so and keep what they typed.
 */
export async function sendFeedback(_: FeedbackState, form: FormData): Promise<FeedbackState> {
  const message = String(form.get("message") ?? "").trim().slice(0, MAX_LENGTH);
  const problem = (error: string): FeedbackState => ({ ok: false, error, message });
  if (!message) return problem("Write your feedback first.");

  try {
    const requestHeaders = await headers();
    const session = await getRequestSession(requestHeaders);
    if (!session) return problem("You've been signed out. Copy your feedback, then log in again to send it.");
    const owner = ownerEmail();
    if (!owner) return problem("Feedback isn't set up on this copy of Baseline+.");
    if (!(await withinRateLimit(`${session.user.id}|feedback`, 3, 60_000)))
      return problem("That's a few in a row. Wait a minute, then send it again.");

    const { email } = session.user;
    await deliver(owner, {
      subject: `Baseline+ feedback from ${email}`,
      replyTo: email,
      text: [
        message,
        "",
        "--",
        `From: ${email}`,
        `Page: ${feedbackPage(form.get("from")) || "unknown"}`,
        `Browser: ${(requestHeaders.get("user-agent") ?? "unknown").slice(0, 300)}`,
        "",
        `Reply to this email to answer ${email}.`,
      ].join("\n"),
    });
    return { ok: true, error: "", message: "" };
  } catch {
    console.error("Unable to email feedback to the owner.");
    return problem("Your feedback didn't send. Please try again in a minute.");
  }
}
