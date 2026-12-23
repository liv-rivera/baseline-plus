import { useCallback, useEffect, useRef, useState } from 'react';

import { api, errorMessage } from '@/lib/api';
import type { CheckInDay, CheckInField, CheckInSettings, Prompt, SavedAnswer } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { sameAnswers, toSaved, type Answers } from './answers';
import { useOutbox, useOutboxState } from './outbox-provider';
import { isTemporary, type CheckInSaver, type SaveStatus } from './saver';

/** On a weak signal, show the form from the phone's own copy after this long. */
const SLOW_MS = 2500;

export type LoadedCheckIn = {
  /** Changes when the form has to start over with other answers or questions. */
  version: number;
  settings: CheckInSettings;
  /** The answers to start from, sent or not. */
  answers: Record<string, SavedAnswer>;
  prompts: Prompt[];
  saver: CheckInSaver;
  /** Shown from the phone's copy, which has no prompts. */
  fromCopy: boolean;
};

const IDLE: SaveStatus = { state: 'idle' };

const forForm = (fields: CheckInField[], answers: Answers) =>
  Object.fromEntries(
    fields.flatMap((field) => {
      const saved = toSaved(field, answers[field.id]);
      return saved ? [[field.id, saved]] : [];
    })
  );

/** One day's questions and answers, kept in step with edits made on the web. */
export function useCheckIn(date: string) {
  const outbox = useOutbox();
  const status = useOutboxState().statuses[date] ?? IDLE;
  const [loaded, setLoaded] = useState<LoadedCheckIn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const current = useRef<LoadedCheckIn | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    const superseded = () => request !== latestRequest.current;
    const saver = outbox.open(date);

    const show = (settings: CheckInSettings, prompts: Prompt[], fromCopy = false) => {
      const next: LoadedCheckIn = {
        version: (current.current?.version ?? 0) + 1,
        settings,
        answers: forForm(settings.fields, saver.answers()),
        prompts,
        saver,
        fromCopy,
      };
      if (!current.current) saver.settle();
      current.current = next;
      setLoaded(next);
    };
    const showCopy = () => {
      if (superseded() || current.current || !outbox.settings) return;
      show(outbox.settings, [], true);
    };

    const slow = setTimeout(showCopy, SLOW_MS);
    try {
      for (;;) {
        // Unsent answers get another try first, so what comes back includes them.
        await saver.flush(saver.status.state === 'waiting');
        if (superseded()) return;
        const revision = saver.revision;
        const [settings, day] = await Promise.all([
          api<CheckInSettings>('/api/check-ins/settings'),
          api<CheckInDay>(`/api/check-ins/${date}`),
        ]);
        if (superseded()) return;
        // An answer went out while this was loading, so what came back is already behind the form.
        if (saver.sending || saver.revision !== revision) continue;

        const shown = saver.answers();
        saver.fit(settings.fields);
        saver.take(day.checkIn);
        const before = current.current;
        const unchanged =
          before &&
          !saver.stale &&
          !(before.fromCopy && day.prompts.length) &&
          sameAnswers(shown, saver.answers()) &&
          JSON.stringify(before.settings.fields) === JSON.stringify(settings.fields);
        saver.stale = false;
        if (!unchanged) show(settings, day.prompts);
        outbox.remember(settings, date);
        setError(null);
        setOffline(false);
        // What held these up may have been a question that's gone now.
        if (saver.busy) await saver.flush();
        // The connection is there, so other days can go too.
        void outbox.sendAll();
        return;
      }
    } catch (caught) {
      if (superseded()) return;
      const away = isTemporary(caught);
      if (away) showCopy();
      setOffline(away);
      setError(away && current.current ? null : errorMessage(caught));
    } finally {
      clearTimeout(slow);
    }
  }, [date, outbox]);

  // The day or its questions turned out to be changed somewhere else, so the form is behind.
  useEffect(() => {
    if (status.state === 'saving' || status.state === 'waiting') return;
    if (current.current?.saver.stale) void load();
  }, [status, load]);

  useLoadOnShow(load);

  return { loaded, error, offline, status, load };
}
