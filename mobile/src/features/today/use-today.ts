import { useCallback, useRef, useState } from 'react';

import { useReminder } from '@/features/reminder/reminder-provider';
import { api, errorMessage } from '@/lib/api';
import type { TodaySummary } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

/**
 * The day's summary. It reads again whenever the tab is opened or the app comes back
 * to the front, and keeps showing the last answer while it does.
 */
export function useToday(date: string) {
  const [summary, setSummary] = useState<TodaySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { reminder } = useReminder();
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await api<TodaySummary>(`/api/today?date=${date}`);
      if (request !== latestRequest.current) return;
      // Checked in on the website, perhaps.
      if (next.checkIn) void reminder?.checkedIn(date);
      setSummary(next);
      setError(null);
    } catch (caught) {
      if (request === latestRequest.current) setError(errorMessage(caught));
    }
  }, [date, reminder]);

  useLoadOnShow(load);

  // Yesterday's numbers must never pass for today's after midnight.
  return { summary: summary?.date === date ? summary : null, error, load };
}
