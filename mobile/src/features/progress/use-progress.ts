import { useCallback, useRef, useState } from 'react';

import { api } from '@/lib/api';
import type { CheckInProgress } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

/**
 * What the day's check-in gives back. It's an extra, so when it can't be read the screen
 * goes on without it and keeps the last answer.
 */
export function useProgress(date: string) {
  const [progress, setProgress] = useState<CheckInProgress | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await api<CheckInProgress>(`/api/check-ins/progress?date=${date}`);
      if (request === latestRequest.current) setProgress(next);
    } catch {
      // The check-in itself reports connection problems.
    }
  }, [date]);

  useLoadOnShow(load);

  return { progress: progress?.date === date ? progress : null, load };
}
