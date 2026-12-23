import { useCallback, useState } from 'react';

import { errorMessage } from '@/lib/api';

export type Notice = { ok: boolean; text: string } | null;

/** One change at a time: whether it's being saved, and what came of it. */
export function useChange() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  /** Runs `change`, which returns what to tell the person. True when it went through. */
  const run = useCallback(async (change: () => Promise<string | Notice>): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await change();
      const next = typeof result === 'string' ? { ok: true, text: result } : result;
      setNotice(next);
      return next?.ok ?? true;
    } catch (error) {
      setNotice({ ok: false, text: errorMessage(error) });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, notice, run };
}
