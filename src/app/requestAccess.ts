"use server";

import { headers } from "next/headers";
import { appBaseUrl } from "@/lib/appUrl";
import { sendAccountEmail } from "@/lib/accountEmail";
import { ownerEmail } from "@/lib/betaInvites";
import { isBetaFull } from "@/lib/betaSpots";
import { addRequest, validateRequestEmail, withinRequestLimit } from "@/lib/betaRequests";

export interface RequestState {
  ok: boolean;
  message: string;
  /** What the person typed, so a problem doesn't clear the form. */
  email: string;
  note: string;
  iphone: boolean;
  /** The beta was full when they sent it, so they joined the waitlist. */
  waitlist?: boolean;
}

/**
 * Anyone can ask for beta access. The answer is the same whether or not the address already asked,
 * has an invite or has an account, so the form can't be used to look people up. Once the beta is full
 * everyone who asks joins the waitlist, which is the same list of requests, oldest first.
 */
export async function requestAccess(_: RequestState, form: FormData): Promise<RequestState> {
  const typed = { email: String(form.get("email") ?? "").slice(0, 300), note: String(form.get("note") ?? "").slice(0, 300), iphone: form.get("iphone") === "yes" };
  const problem = (message: string): RequestState => ({ ok: false, message, ...typed });

  const checked = validateRequestEmail(typed.email);
  if (!checked.ok) return problem(checked.message);
  const done: RequestState = { ok: true, message: "", email: checked.email, note: "", iphone: false };
  // A field people can't see. Only bots fill it in.
  if (form.get("website")) return done;

  const owner = ownerEmail();
  if (!owner) return problem("Baseline+ isn't taking requests right now.");
  try {
    // Vercel sets this header itself, so it can't be faked there.
    const client = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (!(await withinRequestLimit(client))) return problem("That's a few tries in a row. Wait a minute, then send it again.");
    const saved = await addRequest(checked.email, typed.note, typed.iphone);
    if (saved === "full") return problem("We've had a lot of requests today. Please try again tomorrow.");
    if (saved === "new") {
      try {
        await sendAccountEmail("request", owner, `${appBaseUrl() ?? "http://localhost:3000"}/home/settings/invites`);
      } catch {
        // The request is saved and shows in Settings, so the person asking did nothing wrong.
        console.error("Unable to email the owner about a beta request.");
      }
    }
    // Checked again here: the last spot may have gone while the page was open.
    return { ...done, waitlist: await isBetaFull() };
  } catch {
    return problem("Your request didn't save. Please try again in a minute.");
  }
}
