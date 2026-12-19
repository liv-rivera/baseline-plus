/**
 * Where this copy of the app lives on the web.
 *
 * Production and local development set BETTER_AUTH_URL. Vercel preview
 * deployments (staging, one per pull request) don't: each gets its own
 * address, which Vercel provides in VERCEL_BRANCH_URL and VERCEL_URL.
 */
type Env = Record<string, string | undefined>;

export function appBaseUrl(env: Env = process.env): string | undefined {
  const configured = env.BETTER_AUTH_URL || env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (env.VERCEL_ENV === "preview") {
    const host = env.VERCEL_BRANCH_URL || env.VERCEL_URL;
    if (host) return `https://${host}`;
  }
  return undefined;
}

/** Extra origins a preview deployment answers on (its branch address and its own address). */
export function previewOrigins(env: Env = process.env): string[] {
  if (env.VERCEL_ENV !== "preview") return [];
  return [env.VERCEL_BRANCH_URL, env.VERCEL_URL]
    .filter((host): host is string => Boolean(host))
    .map((host) => `https://${host}`);
}
