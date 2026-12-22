export type PushSubscriptionInput = { endpoint: string; keys: { p256dh: string; auth: string } };

// The push services browsers use. The server posts to whatever address it's given, so an
// address anywhere else is refused.
const PUSH_HOSTS = [
  /^web\.push\.apple\.com$/,
  /\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];

const isKey = (value: unknown, min: number, max: number): value is string =>
  typeof value === "string" && value.length >= min && value.length <= max && /^[\w-]+=*$/.test(value);

/** A browser's push subscription, or null when it isn't one we can safely send to. */
export function parseSubscription(value: unknown): PushSubscriptionInput | null {
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } | null };
  if (typeof endpoint !== "string" || endpoint.length > 2000 || !URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.port || url.username || !PUSH_HOSTS.some((host) => host.test(url.hostname))) return null;
  if (!isKey(keys?.p256dh, 80, 100) || !isKey(keys?.auth, 16, 40)) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

export const isReminderHour = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 23;
