import { NextResponse } from "next/server";
import { getRequestSession } from "@/lib/auth-session";
import { authorizeUrl, ouraConfigured } from "@/lib/deviceSync/oura";
import { FLOW_COOKIE, FLOW_COOKIE_PATH, FLOW_SECONDS, redirectUri, resultUrl, startFlow } from "@/lib/deviceSync/ouraFlow";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";

/** Sends the signed-in person to Oura to approve the connection. Nothing is saved until they come back. */
export async function GET(request: Request) {
  const from = new URL(request.url).searchParams.get("from") === "setup" ? "setup" : "settings";
  try {
    const session = await getRequestSession(request.headers);
    if (!session) return NextResponse.redirect(new URL("/", resultUrl({})));
    if (!ouraConfigured() || !canStoreSecrets()) return NextResponse.redirect(resultUrl({ problem: "setup" }, from));
    const { state, verifier, cookie } = startFlow(session.user.id, from);
    const response = NextResponse.redirect(authorizeUrl(redirectUri(), state, verifier));
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set(FLOW_COOKIE, cookie, {
      httpOnly: true,
      secure: redirectUri().startsWith("https:"),
      sameSite: "lax",
      path: FLOW_COOKIE_PATH,
      maxAge: FLOW_SECONDS,
    });
    return response;
  } catch {
    console.error("Unable to start connecting Oura.");
    return NextResponse.redirect(resultUrl({ problem: "failed" }, from));
  }
}
