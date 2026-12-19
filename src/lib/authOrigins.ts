/** The iPhone app's URL scheme (mobile/app.json "scheme"). */
export const APP_SCHEME = "baselineplus";

/**
 * Origins allowed to send cookie-carrying auth requests and to be used as
 * callback URLs.
 *
 * - The web app's own origin.
 * - The phone app. Native requests carry no Origin header, so the Better Auth
 *   Expo client sends `expo-origin: baselineplus://` and the server plugin
 *   copies it into Origin, where it is checked against this list.
 * - In development only, Expo Go and dev-client addresses (exp://...).
 */
export function authTrustedOrigins(
  baseURL: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string[] {
  const origins = [new URL(baseURL).origin, `${APP_SCHEME}://`];
  if (nodeEnv === "development") {
    origins.push("exp://", "exp://**", "exp://192.168.*.*:*/**");
  }
  return origins;
}
