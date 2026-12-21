import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { appBaseUrl } from "@/lib/appUrl";
import { decryptSecret, encryptSecret } from "./secrets";

// What has to survive the trip to Oura's approval page and back, kept in a short-lived
// encrypted cookie. It ties the answer to the browser and the account that started it.

export const FLOW_COOKIE = "baseline-oura-connect";
export const FLOW_COOKIE_PATH = "/api/connections/oura";
export const FLOW_SECONDS = 600;
const CONTEXT = "oura-connect";

type Flow = { state: string; verifier: string; userId: string; expires: number };

export const redirectUri = () => `${appBaseUrl() ?? "http://localhost:3000"}/api/connections/oura/callback`;

export const settingsUrl = (query: Record<string, string>) =>
  `${appBaseUrl() ?? "http://localhost:3000"}/home/settings/connections?${new URLSearchParams(query)}`;

export function startFlow(userId: string) {
  const flow: Flow = {
    state: randomBytes(24).toString("base64url"),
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
