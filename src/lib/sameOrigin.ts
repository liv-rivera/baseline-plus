import { appBaseUrl, previewOrigins } from "@/lib/appUrl";
import { APP_SCHEME } from "@/lib/authOrigins";

/**
 * Refuses browser requests sent from another site to the app's own write routes.
 *
 * Session cookies are SameSite=Lax, so most cross-site requests already arrive
 * signed out. This is the second lock: a POST whose Origin isn't this app (or
 * that the browser marks cross-site) is turned away before the session is read.
 * Requests with no Origin and no Fetch Metadata (curl, tests) carry no browser
 * cookies by accident, so they fall through to the normal sign-in check.
 */
export function appOrigins(env: Record<string, string | undefined> = process.env): string[] {
  return [
    ...new Set([
      new URL(appBaseUrl(env) ?? "http://localhost:3000").origin,
      ...previewOrigins(env),
      // The phone app, if its requests ever carry an Origin.
      `${APP_SCHEME}://`,
    ]),
  ];
}

export function isCrossSiteRequest(request: Request, trusted: string[] = appOrigins()): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return true;
  const origin = request.headers.get("origin");
  if (origin === null) return false;
  if (origin === "null") return true;
  if (trusted.includes(origin)) return false;
  // Same host the request was sent to (e.g. 127.0.0.1 instead of localhost in development).
  const host = request.headers.get("host");
  try {
    return !host || new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export const crossSiteResponse = () =>
  Response.json({ error: "This request came from another site." }, { status: 403 });
