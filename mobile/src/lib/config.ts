/**
 * Where the app finds the Baseline+ web app and its API.
 * Set EXPO_PUBLIC_API_URL in mobile/.env.local to point at a local
 * `npm run dev` server (use your Mac's LAN address, not localhost, on a phone).
 */
const DEFAULT_API_URL = 'https://baselineplus.app';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '');

/** A page on the web app, e.g. webUrl('/home') for the full dashboard. */
export function webUrl(path: string): string {
  return `${API_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
