import { useCallback, useRef, useState } from 'react';

import { api, errorMessage } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { useLoadOnShow } from '@/lib/use-load-on-show';

// The last answers, so going from one screen to the next doesn't start from a spinner.
// They belong to one account and go when another logs in.
let owner: string | null = null;
const answers = new Map<string, unknown>();

function answersFor(userId: string) {
  if (owner !== userId) {
    owner = userId;
    answers.clear();
  }
  return answers;
}

/** Drops every kept answer, after a change that makes them all wrong. */
export const forgetAnswers = () => answers.clear();

/** Reads `path` each time the screen shows, with the last answer in place until the new one is in. */
export function useCached<T>(path: string) {
  const userId = authClient.useSession().data?.user.id ?? '';
  const [data, setData] = useState<T | null>(() => (answersFor(userId).get(path) as T | undefined) ?? null);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await api<T>(path);
      if (request !== latestRequest.current) return;
      answersFor(userId).set(path, next);
      setData(next);
      setError(null);
    } catch (caught) {
      if (request === latestRequest.current) setError(errorMessage(caught));
    }
  }, [path, userId]);

  useLoadOnShow(load);

  /** Puts a saved change in place without reading again. A read already on its way is older, so it's ignored. */
  const set = useCallback(
    (next: T) => {
      latestRequest.current++;
      answersFor(userId).set(path, next);
      setData(next);
      setError(null);
    },
    [path, userId]
  );

  return { data, error, load, set };
}
