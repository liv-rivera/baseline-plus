import { useCallback } from 'react';

import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import type { SyncedDevices } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { SYNC_TIMEOUT_MS } from './connect-oura';

const HOUR = 60 * 60 * 1000;

let last: { userId: string; at: number } | null = null;

/**
 * Brings in new days from Oura and Garmin when the app opens, at most once an hour, and calls
 * `onChanged` if there were any. Problems show under Connected devices, not here.
 */
export function useDeviceSync(onChanged: () => void) {
  const userId = authClient.useSession().data?.user.id;
  const sync = useCallback(async () => {
    if (!userId || (last?.userId === userId && Date.now() - last.at < HOUR)) return;
    const asked = { userId, at: Date.now() };
    last = asked;
    try {
      const { results } = await api<SyncedDevices>('/api/connections/sync', { method: 'POST', timeoutMs: SYNC_TIMEOUT_MS });
      if (results.some(({ changedDays }) => changedDays > 0)) onChanged();
    } catch {
      // No connection, perhaps, so the next time the app is opened tries again.
      if (last === asked) last = null;
    }
  }, [userId, onChanged]);
  useLoadOnShow(sync);
}
