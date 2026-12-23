import { useCallback, useRef, useState } from 'react';

import { useReminder } from '@/features/reminder/reminder-provider';
import { api, errorMessage } from '@/lib/api';
import type { CheckInDay, CheckInSettings } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { CheckInSaver, type CheckInApi, type SaveStatus } from './saver';

const calls: CheckInApi = {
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

export type LoadedCheckIn = {
  /** Changes when the form has to start over with fresh answers from the server. */
  version: number;
  settings: CheckInSettings;
  day: CheckInDay;
  saver: CheckInSaver;
};

/** One day's questions and answers, kept in step with edits made on the web. */
export function useCheckIn(date: string) {
  const [loaded, setLoaded] = useState<LoadedCheckIn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>({ state: 'idle' });
  const { reminder } = useReminder();
  const current = useRef<LoadedCheckIn | null>(null);

  const load = useCallback(async () => {
    try {
      const [settings, day] = await Promise.all([
        api<CheckInSettings>('/api/check-ins/settings'),
        api<CheckInDay>(`/api/check-ins/${date}`),
      ]);
      setError(null);
      if (day.checkIn) void reminder?.checkedIn(date);
      const before = current.current;
      // Answers on their way out, or nothing new: leave the form as it is.
      const unchanged =
        before &&
        (before.saver.busy ||
          (!before.saver.stale &&
            before.saver.revision === day.checkIn?.revision &&
            JSON.stringify(before.settings.fields) === JSON.stringify(settings.fields)));
      if (unchanged) return;
      const saver: CheckInSaver = new CheckInSaver(date, day.checkIn, calls, (next) => {
        setStatus(next);
        // Here and not on the screen, because a save can finish after the day was left.
        if (next.state === 'saved') void reminder?.checkedIn(date, saver.revision !== undefined);
      });
      const next: LoadedCheckIn = {
        version: (before?.version ?? 0) + 1,
        settings,
        day,
        saver,
      };
      current.current = next;
      setStatus({ state: 'idle' });
      setLoaded(next);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [date, reminder]);

  // Unsent answers get another try when the tab or the app is opened again.
  const refresh = useCallback(async () => {
    await current.current?.saver.flush();
    await load();
  }, [load]);

  useLoadOnShow(refresh);

  return { loaded, error, status, load };
}
