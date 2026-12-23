import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

import { authClient } from '@/lib/auth';

import { compareWithSeen } from './patterns';

// What this phone had shown when the app was opened, per account. A new pattern stays new on
// every tab until the app is next started, so it isn't missed at the bottom of a screen.
const atLaunch = new Map<string, Promise<string[]>>();

/** Where this phone notes the patterns an account has seen. */
export const seenPatternsKey = (userId: string) => `patterns-seen.${userId.replace(/[^\w.-]/g, '_')}`;

const read = (name: string) => {
  let seen = atLaunch.get(name);
  if (!seen) {
    seen = SecureStore.getItemAsync(name).then((saved) => (saved ? (JSON.parse(saved) as string[]) : []));
    atLaunch.set(name, seen);
  }
  return seen;
};

/** The patterns among `keys` that are new to this phone, and whether they're its first ever. */
export function useNewPatterns(keys: string[]) {
  const userId = authClient.useSession().data?.user.id;
  const [result, setResult] = useState<{ fresh: string[]; first: boolean }>({ fresh: [], first: false });
  const list = JSON.stringify(keys);

  useEffect(() => {
    const now = JSON.parse(list) as string[];
    if (!userId || !now.length) return;
    let stopped = false;
    const name = seenPatternsKey(userId);
    void (async () => {
      try {
        const seen = await read(name);
        const { fresh, remember } = compareWithSeen(now, seen);
        if (!stopped) setResult({ fresh, first: seen.length === 0 });
        if (fresh.length) await SecureStore.setItemAsync(name, JSON.stringify(remember));
      } catch {
        // Without the phone's own note, a pattern is shown the ordinary way.
      }
    })();
    return () => {
      stopped = true;
    };
  }, [userId, list]);

  return { fresh: result.fresh.filter((key) => keys.includes(key)), first: result.first };
}
