import "server-only";
import { NextResponse } from "next/server";
import { getRequestSession } from "./auth-session";

// Shared pieces for the signed-in JSON API that the phone app uses (T275).
// The app sends the same Better Auth session cookie as the website, so every route
// reads the session from the request headers and only ever touches that owner's rows.

export const unavailable = () =>
  NextResponse.json({ error: "Your records are temporarily unavailable. Please try again." }, { status: 503 });

export const apiError = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Responses are per person and change often, so nothing may cache them. */
export const NO_STORE = { "Cache-Control": "private, no-store" } as const;

export const ok = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

/** The signed-in owner's id, or a response to return straight away (401, or 503 when the session store is down). */
export async function requireOwner(request: Request): Promise<string | NextResponse> {
  try {
    const session = await getRequestSession(request.headers);
    return session ? session.user.id : apiError(401, "Authentication required.");
  } catch {
    return unavailable();
  }
}

/**
 * Writes must be JSON. Browsers can't send a cross-site PUT or DELETE, or a JSON body,
 * without a CORS preflight, which these routes never approve, so this also keeps other
 * sites from writing with a visitor's cookie.
 */
export function isJsonRequest(request: Request) {
  return (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() === "application/json";
}

/** The `date` query value, or today's date in UTC when it is left out. */
export function requestedDate(request: Request, now = new Date()) {
  return new URL(request.url).searchParams.get("date") ?? now.toISOString().slice(0, 10);
}

/** The JSON object a write sent, or the response that says what's wrong with it. */
export async function readJsonObject(request: Request, maxBytes = 16 * 1024): Promise<Record<string, unknown> | NextResponse> {
  if (!isJsonRequest(request)) return apiError(415, "Send the change as JSON.");
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return apiError(413, "That change is too large.");
    body = JSON.parse(text);
  } catch {
    return apiError(400, "The change is not valid JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return apiError(400, "Send the change as an object.");
  return body as Record<string, unknown>;
}
