import { NextResponse, type NextRequest } from "next/server";
import { getRequestSession } from "@/lib/auth-session";
import { exchangeCode } from "@/lib/deviceSync/oura";
import { appReturnUrl, FLOW_COOKIE, FLOW_COOKIE_PATH, finishFlow, redirectUri, settingsUrl } from "@/lib/deviceSync/ouraFlow";
import { connectOura } from "@/lib/deviceSync/sync";
import { countUseSoon } from "@/lib/usageCounts";

/** Where Oura sends people back. The settings page then runs the first sync. */
export async function GET(request: NextRequest) {
  const app = appReturnUrl(request.nextUrl.searchParams);
  if (app) return new Response(null, { status: 302, headers: { Location: app, "Cache-Control": "private, no-store" } });
  const done = (query: Record<string, string>) => {
    const response = NextResponse.redirect(settingsUrl(query));
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set(FLOW_COOKIE, "", { path: FLOW_COOKIE_PATH, maxAge: 0 });
    return response;
  };
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return NextResponse.redirect(new URL("/", settingsUrl({})));
    const query = request.nextUrl.searchParams;
    const verifier = finishFlow(request.cookies.get(FLOW_COOKIE)?.value, query.get("state"), session.user.id);
    if (!verifier) return done({ problem: "expired" });
    const code = query.get("code");
    if (!code) return done({ problem: query.get("error") === "access_denied" ? "cancelled" : "failed" });
    await connectOura(session.user.id, await exchangeCode(code, redirectUri(), verifier));
    countUseSoon(session.user.id, "import");
    return done({ connected: "oura" });
  } catch {
    console.error("Unable to finish connecting Oura.");
    return done({ problem: "failed" });
  }
}
