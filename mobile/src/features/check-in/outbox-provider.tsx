import { addNetworkStateListener } from 'expo-network';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useReminder } from '@/features/reminder/reminder-provider';
import { api } from '@/lib/api';
import type { CheckInDay, CheckInSettings } from '@/lib/types';

import { CheckInOutbox } from './outbox';
import { phoneFiles } from './phone-files';
import type { CheckInApi } from './saver';

/** The phone doesn't always notice that a weak signal got better, so try now and then too. */
const RETRY_MS = 60_000;

export const KEPT_ON_PHONE = "Saved on this phone. We'll send it once there's a connection.";

const calls: CheckInApi = {
  fields: async () => (await api<CheckInSettings>('/api/check-ins/settings')).fields,
  read: async (date) => (await api<CheckInDay>(`/api/check-ins/${date}`)).checkIn,
  save: async (date, answers, revision) =>
    (
      await api<{ revision: string }>(`/api/check-ins/${date}`, {
        method: 'PUT',
        body: { answers, revision },
      })
    ).revision,
  clear: async (date, revision) => {
    await api(`/api/check-ins/${date}?revision=${encodeURIComponent(revision)}`, { method: 'DELETE' });
  },
};

/** The outbox of whoever is logged in, for screens outside the tabs. */
let live: CheckInOutbox | null = null;

/** Deletes all data on the server, and with it every check-in kept on this phone. */
export const deleteWithCheckIns = <T,>(deleteOnServer: () => Promise<T>): Promise<T> =>
  live ? live.deleteAll(deleteOnServer) : deleteOnServer();

const OutboxContext = createContext<CheckInOutbox | null>(null);

/** Sends check-ins that had to wait: when the app opens, when the connection is back, and each minute. */
export function OutboxProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const { reminder } = useReminder();
  const [outbox] = useState(
    () => new CheckInOutbox(calls, phoneFiles(userId), (date, has) => void reminder?.checkedIn(date, has))
  );

  useEffect(() => {
    live = outbox;
    void outbox.start();
    const send = () => {
      if (outbox.getState().waiting.length) void outbox.sendAll();
    };
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') send();
    });
    const network = addNetworkStateListener(({ isConnected }) => {
      if (isConnected) send();
    });
    const timer = setInterval(send, RETRY_MS);
    return () => {
      app.remove();
      network.remove();
      clearInterval(timer);
      outbox.stop();
      if (live === outbox) live = null;
    };
  }, [outbox]);

  return <OutboxContext value={outbox}>{children}</OutboxContext>;
}

export function useOutbox(): CheckInOutbox {
  const outbox = useContext(OutboxContext);
  if (!outbox) throw new Error('useOutbox needs an OutboxProvider.');
  return outbox;
}

export function useOutboxState() {
  const outbox = useOutbox();
  return useSyncExternalStore(outbox.subscribe, outbox.getState, outbox.getState);
}
