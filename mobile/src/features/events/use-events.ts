import { useEffect, useState } from 'react';

import { authClient } from '@/lib/auth';
import type { Events } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

import { plansOnPhone } from './plans-on-phone';

export const EVENTS_PATH = '/api/events';

function readCopy(userId: string): Events | null {
  try {
    return JSON.parse(plansOnPhone.read(userId) ?? 'null') as Events | null;
  } catch {
    return null;
  }
}

/** The person's events. Without a connection it's the last copy on this phone. */
export function useEvents() {
  const userId = authClient.useSession().data?.user.id ?? '';
  const { data, error, load, set } = useCached<Events>(EVENTS_PATH);
  const [copy] = useState(() => (data ? null : readCopy(userId)));

  useEffect(() => {
    if (data && userId) plansOnPhone.write(userId, JSON.stringify(data));
  }, [data, userId]);

  return { data: data ?? copy, error, load, set };
}
