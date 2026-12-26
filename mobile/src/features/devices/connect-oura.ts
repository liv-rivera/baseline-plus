import * as Linking from 'expo-linking';
import { openAuthSessionAsync } from 'expo-web-browser';

import type { Notice } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import type { OuraFlow } from '@/lib/types';

/** The server gives a sync up to a minute. */
export const SYNC_TIMEOUT_MS = 65_000;

export const syncDevice = (provider: 'oura' | 'garmin') =>
  api<{ ok: boolean; message: string }>(`/api/connections/${provider}`, { method: 'POST', timeoutMs: SYNC_TIMEOUT_MS });

const PATH = '/api/connections/oura/app';
/** Where the website sends Oura's answer, which closes the log-in window. */
const RETURN_URL = 'baselineplus://settings/connections';

/** Connects Oura and brings in the first days. `onConnected` runs in between, since that can take a minute. */
export async function connectOura(onConnected: () => Promise<void>): Promise<Notice> {
  const notice = await approveOura();
  if (notice) return notice;
  await onConnected();
  const { ok, message } = await syncDevice('oura');
  return { ok, text: ok ? `Oura is connected. ${message}` : message };
}

/** Opens Oura to approve the connection and saves it. Null when connected, or what to tell the person. */
async function approveOura(): Promise<Notice> {
  const { url, flow } = await api<OuraFlow>(PATH, { method: 'POST' });
  const result = await openAuthSessionAsync(url, RETURN_URL);
  if (result.type !== 'success') return { ok: false, text: "Oura wasn't connected, because its page was closed." };
  const { state, code, problem } = Linking.parse(result.url).queryParams ?? {};
  if (problem === 'cancelled') return { ok: false, text: "Oura wasn't connected, because the request was cancelled." };
  if (!state || !code) return { ok: false, text: "Oura couldn't be connected. Please try again." };
  await api(PATH, { method: 'PUT', body: { flow, state, code } });
  return null;
}
