import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { api, errorMessage } from '@/lib/api';

import { askForAddedHealth, askForHealth, hasAppleHealth, readHealth } from './apple-health';
import { HealthSync, type HealthState } from './health-sync';

const PATH = '/api/apple-health';

/** One note per account, so a second person logging in on this phone starts with sync off. */
export const healthNoteKey = (userId: string) => `apple-health.${userId.replace(/[^\w.-]/g, '_')}`;

function createSync(userId: string) {
  const key = healthNoteKey(userId);
  return new HealthSync({
    ask: askForHealth,
    askForAdded: askForAddedHealth,
    read: readHealth,
    connect: () => api(PATH, { method: 'PUT' }),
    disconnect: () => api(PATH, { method: 'DELETE' }),
    send: (batch) => api(PATH, { method: 'POST', body: batch }),
    load: async () => {
      const saved = await SecureStore.getItemAsync(key);
      return saved === null ? null : Number(saved) || 0;
    },
    store: (last) =>
      last === null
        ? SecureStore.deleteItemAsync(key)
        : SecureStore.setItemAsync(key, String(last)),
    message: errorMessage,
  });
}

const HealthContext = createContext<HealthSync | null>(null);

/** Keeps Apple Health in step while someone is logged in. Does nothing on a device without it. */
export function HealthProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const sync = useMemo(() => (userId && hasAppleHealth() ? createSync(userId) : null), [userId]);

  useEffect(() => {
    if (!sync) return;
    void sync.start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync.sync();
    });
    return () => subscription.remove();
  }, [sync]);

  return <HealthContext value={sync}>{children}</HealthContext>;
}

const nothing = () => () => {};
const none = () => null;

/** The sync and its state, or nulls on a device without Apple Health. */
export function useHealth(): { sync: HealthSync | null; state: HealthState | null } {
  const sync = useContext(HealthContext);
  const state = useSyncExternalStore<HealthState | null>(
    sync?.subscribe ?? nothing,
    sync?.getState ?? none,
    none
  );
  return { sync, state };
}
