import { NextResponse } from "next/server";
import { getDatabasePool } from "@/lib/database";

export const runtime = "nodejs";

const DATABASE_TIMEOUT_MS = 3000;

// The release the response came from, so a check can tell which deploy answered.
// Commit SHAs are public in the repository; nothing else about the setup is shown.
const release = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local";

async function databaseReachable(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), DATABASE_TIMEOUT_MS);
    });
    await Promise.race([getDatabasePool().query("SELECT 1"), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Health check for uptime monitors and the owner. Public and signed-out on purpose:
 * it reads no account data and says only whether the app can reach its database.
 */
export async function GET() {
  const database = await databaseReachable();
  if (!database) console.error("Health check: the database is unreachable.");
  return NextResponse.json(
    {
      status: database ? "ok" : "unavailable",
      checks: { database: database ? "ok" : "unavailable" },
      release: release(),
    },
    { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
