import * as Linking from 'expo-linking';
import { openAuthSessionAsync } from 'expo-web-browser';

import type { Notice } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import type { OuraFlow } from '@/lib/types';

const PATH = '/api/connections/oura/app';
/** Where the website sends Oura's answer, which closes the log-in window. */
const RETURN_URL = 'baselineplus://settings/connections';

/** Opens Oura to approve the connection and saves it. Null when connected, or what to tell the person. */
export async function connectOura(): Promise<Notice> {
  const { url, flow } = await api<OuraFlow>(PATH, { method: 'POST' });
  const result = await openAuthSessionAsync(url, RETURN_URL);
  if (result.type !== 'success') return { ok: false, text: "Oura wasn't connected, because its page was closed." };
  const { state, code, problem } = Linking.parse(result.url).queryParams ?? {};
  if (problem === 'cancelled') return { ok: false, text: "Oura wasn't connected, because the request was cancelled." };
  if (!state || !code) return { ok: false, text: "Oura couldn't be connected. Please try again." };
  await api(PATH, { method: 'PUT', body: { flow, state, code } });
  return null;
}
