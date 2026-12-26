import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { appBaseUrl } from "@/lib/appUrl";
import { APP_SCHEME } from "@/lib/authOrigins";
import { decryptSecret, encryptSecret } from "./secrets";

// What has to survive the trip to Oura's approval page and back, kept in a short-lived
// encrypted cookie. It ties the answer to the browser and the account that started it.

export const FLOW_COOKIE = "baseline-oura-connect";
export const FLOW_COOKIE_PATH = "/api/connections/oura";
export const FLOW_SECONDS = 600;
const CONTEXT = "oura-connect";
/** Where a flow started, marked on its state so the answer goes back there. The dot can't turn up in the random part. */
const MARKS = { settings: "", setup: "setup.", app: "app." } as const;
export type FlowStart = keyof typeof MARKS;

type Flow = { state: string; verifier: string; userId: string; expires: number };

export const redirectUri = () => `${appBaseUrl() ?? "http://localhost:3000"}/api/connections/oura/callback`;

const PAGES = { settings: "/home/settings/connections", setup: "/welcome/connect" } as const;

/** The website page that shows how connecting went. */
export const resultUrl = (query: Record<string, string>, from: keyof typeof PAGES = "settings") =>
  `${appBaseUrl() ?? "http://localhost:3000"}${PAGES[from]}?${new URLSearchParams(query)}`;

export const startedFromSetup = (state: string | null) => state?.startsWith(MARKS.setup) ?? false;

/**
 * The way back into the phone app, or null when the website started this flow. Oura only knows
 * one address, so its answer passes through the callback. It's no use without the app's flow.
 */
export function appReturnUrl(query: URLSearchParams): string | null {
  const state = query.get("state");
  if (!state?.startsWith(MARKS.app)) return null;
  const code = query.get("code");
  const answer: Record<string, string> = code ? { state, code } : { problem: query.get("error") === "access_denied" ? "cancelled" : "failed" };
  return `${APP_SCHEME}://settings/connections?${new URLSearchParams(answer)}`;
}

export function startFlow(userId: string, from: FlowStart = "settings") {
  const flow: Flow = {
    state: MARKS[from] + randomBytes(24).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
    userId,
    expires: Date.now() + FLOW_SECONDS * 1000,
  };
  return { ...flow, cookie: encryptSecret(JSON.stringify(flow), CONTEXT).toString("base64url") };
}

/** The verifier for this answer, or null when it doesn't belong to this browser and account. */
export function finishFlow(cookie: string | undefined, state: string | null, userId: string): string | null {
  if (!cookie || !state) return null;
  try {
    const flow = JSON.parse(decryptSecret(Buffer.from(cookie, "base64url"), CONTEXT)) as Flow;
    const [sent, received] = [Buffer.from(flow.state), Buffer.from(state)];
    const matches = sent.length === received.length && timingSafeEqual(sent, received);
    return matches && flow.userId === userId && flow.expires > Date.now() ? flow.verifier : null;
  } catch {
    return null;
  }
}
