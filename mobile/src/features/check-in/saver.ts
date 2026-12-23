import type { SavedCheckIn } from '../../lib/types.ts';

export type Answer = number | boolean | string | { tags: string[]; note: string } | { number: number; unit: string | null } | { range: number } | null;
export type SaveStatus = { state: 'idle' | 'saving' | 'saved' } | { state: 'error'; message: string };

/** The three calls the saver makes. A failed call throws, with `status` when the server answered. */
export type CheckInApi = {
  read: (date: string) => Promise<SavedCheckIn | null>;
  save: (date: string, answers: Record<string, Answer>, revision?: string) => Promise<string>;
  clear: (date: string, revision: string) => Promise<void>;
};

const isConflict = (error: unknown) => (error as { status?: number } | null)?.status === 409;

export const isEmptyAnswer = (value: Answer) =>
  value === null ||
  value === '' ||
  (typeof value === 'object' && 'tags' in value && !value.tags.length && !value.note.trim());

/**
 * Saves check-in answers one request at a time, the same way the web app's
 * QuickCheckInSaver does. Answers given while a save is running go together in the
 * next one, so fast tapping never trips the revision check. If the day was edited
 * somewhere else, it reads the new revision once and sends only the answers given
 * here, leaving the others alone.
 */
export class CheckInSaver {
  /** True once an edit made somewhere else was found, so the form is behind the server. */
  stale = false;
  private pending = new Map<string, Answer>();
  private running = false;
  /** The revision this saver last saw. It moves with every save. */
  revision: string | undefined;
  /** Fields that have a saved answer. */
  private answered: Set<string>;
  private readonly date: string;
  private readonly calls: CheckInApi;
  private readonly onStatus: (status: SaveStatus) => void;

  constructor(
    date: string,
    saved: SavedCheckIn | null,
    calls: CheckInApi,
    onStatus: (status: SaveStatus) => void
  ) {
    this.date = date;
    this.calls = calls;
    this.onStatus = onStatus;
    this.revision = saved?.revision;
    this.answered = new Set(Object.keys(saved?.answers ?? {}));
  }

  /** True while an answer is on its way or still waiting to be sent. */
  get busy() {
    return this.running || this.pending.size > 0;
  }

  save(fieldId: string, value: Answer) {
    this.pending.set(fieldId, isEmptyAnswer(value) ? null : value);
    return this.flush();
  }

  /**
   * Forgets answers waiting for questions that were hidden since. The server refuses them,
   * and they would hold up every other answer.
   */
  dropHidden(shown: string[]) {
    for (const id of this.pending.keys()) if (!shown.includes(id)) this.pending.delete(id);
  }

  /** Sends whatever is waiting. Also the "Try again" action after a failure. */
  async flush(): Promise<void> {
    if (this.running || !this.pending.size) return;
    this.running = true;
    this.onStatus({ state: 'saving' });
    try {
      while (this.pending.size) {
        const batch = this.pending;
        this.pending = new Map();
        try {
          await this.send(batch);
        } catch (error) {
          // Keep the failed answers, unless the same field was answered again meanwhile.
          this.pending = new Map([...batch, ...this.pending]);
          this.onStatus({
            state: 'error',
            message: error instanceof Error && error.message ? error.message : 'Not saved. Try again.',
          });
          return;
        }
      }
      this.onStatus({ state: 'saved' });
    } finally {
      this.running = false;
    }
  }

  private async send(batch: Map<string, Answer>, retry = true): Promise<void> {
    const left = new Set(this.answered);
    for (const [id, value] of batch) {
      if (value === null) left.delete(id);
      else left.add(id);
    }
    // Nothing was saved and nothing is left to save.
    if (!left.size && !this.revision) return;
    try {
      if (left.size) {
        this.revision = await this.calls.save(this.date, Object.fromEntries(batch), this.revision);
      } else {
        // The last answer was taken back: a day can't be saved empty, so remove it instead.
        await this.calls.clear(this.date, this.revision!);
        this.revision = undefined;
      }
      this.answered = left;
    } catch (error) {
      if (!isConflict(error) || !retry) throw error;
      const latest = await this.calls.read(this.date);
      this.stale = true;
      this.revision = latest?.revision;
      this.answered = new Set(Object.keys(latest?.answers ?? {}));
      await this.send(batch, false);
    }
  }
}
