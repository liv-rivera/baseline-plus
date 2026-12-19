/**
 * Log helpers that keep account data out of server logs.
 *
 * Server logs (Vercel's runtime logs, the terminal running `npm run dev`) are read
 * by people and kept by the host, so they must never hold emails, tokens, links,
 * notes or metric values. App code logs fixed sentences only. These helpers cover
 * the two places where libraries would otherwise print whole error objects.
 */

type AuthLogLevel = "debug" | "info" | "warn" | "error";

/** The parts of an error that help diagnose a fault without saying whose request it was. */
export function describeError(value: unknown): string | null {
  if (!(value instanceof Error)) return null;
  const code = (value as { code?: unknown }).code;
  // Node and pg error codes are short constants such as ECONNREFUSED or 57P01.
  return typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code) ? `${value.name} (${code})` : value.name;
}

/**
 * Better Auth's logger, minus the extra arguments. Better Auth passes the raw error
 * (with its stack, the database host and sometimes the request's email) after the
 * message; only the error's type and code are kept.
 */
export function logAuthEvent(level: AuthLogLevel, message: string, ...args: unknown[]) {
  const details = args.map(describeError).filter((value): value is string => value !== null);
  const line = `[Better Auth] ${level.toUpperCase()}: ${message}${details.length ? ` [${details.join(", ")}]` : ""}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/**
 * pg emits "error" on the pool when an idle connection drops (database restart,
 * Neon suspending the compute). Without a listener Node treats it as an uncaught
 * exception, which prints the whole client object and can stop the server.
 * The pool replaces the connection on the next request, so a note is enough.
 */
export function logIdleDatabaseError(error: unknown) {
  const detail = describeError(error);
  console.error(`An idle database connection closed; the next request reconnects.${detail ? ` [${detail}]` : ""}`);
}
