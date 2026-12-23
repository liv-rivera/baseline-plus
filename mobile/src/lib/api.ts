import { Platform } from 'react-native';

import { authClient } from '@/lib/auth';
import { API_URL } from '@/lib/config';
import { OFFLINE_MESSAGE } from '@/lib/offline';

const TIMEOUT_MS = 20_000;

/** An answer from the server that isn't a success. `message` is fine to show to the person. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Options = {
  method?: 'GET' | 'PUT' | 'POST' | 'DELETE';
  body?: unknown;
  /** For answers that take the server a while. */
  timeoutMs?: number;
};

/** Calls the signed-in JSON API (docs/api.md) with the session cookie from the Keychain. */
export async function api<T>(path: string, { method = 'GET', body, timeoutMs = TIMEOUT_MS }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // The web preview is a browser, which looks after its own cookies.
  const isWeb = Platform.OS === 'web';
  if (!isWeb) headers.Cookie = await authClient.getCookie();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    let payload: unknown;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        credentials: isWeb ? 'include' : 'omit',
        cache: 'no-store',
        signal: controller.signal,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      payload = await response.json().catch(() => null);
    } catch {
      throw new ApiError(0, OFFLINE_MESSAGE);
    }
    if (response.ok) return payload as T;
    // The session ended on the server, so ask again. That brings back the log-in screen.
    if (response.status === 401) void authClient.getSession();
    const message = (payload as { error?: unknown } | null)?.error;
    throw new ApiError(
      response.status,
      typeof message === 'string' ? message : 'Something went wrong. Please try again.'
    );
  } finally {
    clearTimeout(timer);
  }
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
