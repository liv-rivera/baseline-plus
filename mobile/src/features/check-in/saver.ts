import type { CheckInField, SavedCheckIn } from '../../lib/types.ts';
import {
  answersOf,
  inUnit,
  isEmptyAnswer,
  sameAnswer,
  sameAnswers,
  withUnit,
  type Answer,
  type Answers,
  type Sent,
} from './answers.ts';

export type SaveStatus =
  /** `waiting` means the answers are on this phone and go out once the server can be reached. */
  { state: 'idle' | 'saving' | 'saved' | 'waiting' } | { state: 'error'; message: string };

/** The calls the saver makes. A failed call throws, with `status` when the server answered. */
export type CheckInApi = {
  fields: () => Promise<CheckInField[]>;
  read: (date: string) => Promise<SavedCheckIn | null>;
  save: (date: string, answers: Record<string, Sent>, revision?: string) => Promise<string>;
  clear: (date: string, revision: string) => Promise<void>;
};

/** An answer that hasn't reached the server, with what it takes to send it much later. */
export type Unsent = {
  value: Answer;
  /** When it was given, in milliseconds. */
  at: number;
  /** The unit the question used at the time. */
  unit: string | null;
  /** What the server had when the question was answered here, as far as the phone knew. */
  was: Answer;
  /** Values already sent without hearing back. The server may have them. */
  tried: Answer[];
};

type Options = {
  /** Answers left from an earlier time the app was open. */
  unsent?: Record<string, Unsent>;
  /** Writes the unsent answers to the phone. False when that didn't work. */
  keep?: (unsent: Record<string, Unsent>) => boolean;
  now?: () => number;
};

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/** Trouble that passes on its own: no connection, a server that's down or busy, or a log-in that ran out. */
export const isTemporary = (error: unknown) => {
  const status = statusOf(error);
  return status !== undefined && (status === 0 || status === 401 || status === 429 || status >= 500);
};

/**
 * Saves one day's answers, one request at a time, the same way the web app's
 * QuickCheckInSaver does. Answers given while a save is running go together in the
 * next one, so fast tapping never trips the revision check.
 *
 * Every answer is written to the phone first. When the server can't be reached they wait
 * there, and before they go out the saver reads the day and the questions again, because
 * both may have changed on the website since. For a question answered in both places the
 * newer answer stays. The others are left alone.
 */
export class CheckInSaver {
  /** True once a change made somewhere else was found, so the form is behind. */
  stale = false;
  status: SaveStatus = { state: 'idle' };
  /** The revision this saver last saw. It moves with every save. */
  revision: string | undefined;
  /** What the server had when we last heard from it. */
  private known: Answers;
  private unsent: Map<string, Unsent>;
  /** Whether `known` and the questions are recent enough to send against. */
  private fresh: boolean;
  private running: Promise<void> | null = null;
  private readonly date: string;
  private readonly calls: CheckInApi;
  private readonly onStatus: (status: SaveStatus) => void;
  private readonly keep: (unsent: Record<string, Unsent>) => boolean;
  private readonly now: () => number;

  /** Leave `saved` undefined when the day hasn't been read from the server yet. */
  constructor(
    date: string,
    saved: SavedCheckIn | null | undefined,
    calls: CheckInApi,
    onStatus: (status: SaveStatus) => void,
    { unsent = {}, keep = () => false, now = Date.now }: Options = {}
  ) {
    this.date = date;
    this.calls = calls;
    this.onStatus = onStatus;
    this.keep = keep;
    this.now = now;
    this.revision = saved?.revision;
    this.known = answersOf(saved ?? null);
    this.fresh = saved !== undefined;
    this.unsent = new Map(Object.entries(unsent));
    if (this.unsent.size) this.status = { state: 'waiting' };
  }

  /** True while an answer is on its way or still waiting to be sent. */
  get busy() {
    return this.running !== null || this.unsent.size > 0;
  }

  get sending() {
    return this.running !== null;
  }

  /** The day as the person left it, sent or not. */
  answers(): Answers {
    const answers = { ...this.known };
    for (const [id, { value }] of this.unsent) {
      if (value === null) delete answers[id];
      else answers[id] = value;
    }
    return answers;
  }

  /** What the server has, for the phone's own copy of the day. */
  copy() {
    return { revision: this.revision, answers: this.known };
  }

  /** Starts from the phone's own copy of the day, until the server can be reached. */
  useCopy({ revision, answers }: { revision?: string; answers: Answers }) {
    this.revision = revision;
    this.known = answers;
    this.fresh = false;
  }

  save(fieldId: string, given: Answer, unit: string | null = null) {
    const value = isEmptyAnswer(given) ? null : given;
    const before = this.unsent.get(fieldId);
    const was = before ? before.was : (this.known[fieldId] ?? null);
    const tried = before?.tried ?? [];
    // Tapped and taken back before anything was sent. The server may hold an answer this
    // phone never showed, so there's nothing to clear.
    if (value === null && was === null && !tried.length) this.unsent.delete(fieldId);
    else this.unsent.set(fieldId, { value, at: this.now(), unit, was, tried });
    const kept = this.store();
    if (!this.unsent.size && !this.running) {
      this.report({ state: 'saved' });
      return Promise.resolve();
    }
    // Known to be out of reach: say so at once instead of "Saving" on every tap.
    return this.flush(kept && this.status.state === 'waiting');
  }

  /**
   * Fits waiting answers to the questions as they are now. Answers to questions hidden since
   * are forgotten: the server refuses them, and they would hold up every other answer.
   * Amounts follow a change of unit.
   */
  fit(fields: CheckInField[]) {
    for (const [id, entry] of this.unsent) {
      const field = fields.find((one) => one.id === id);
      if (!field) this.unsent.delete(id);
      else if (field.unit !== entry.unit) {
        const convert = (value: Answer) => inUnit(value, entry.unit, field.unit);
        this.unsent.set(id, {
          ...entry,
          value: convert(entry.value),
          was: convert(entry.was),
          tried: entry.tried.map(convert),
          unit: field.unit,
        });
      }
    }
    this.store();
  }

  /** Takes in the day as the server has it. Answers given here stay unless there's a newer one. */
  take(latest: SavedCheckIn | null) {
    const there = answersOf(latest);
    const changedAt = latest?.updatedAt ? Date.parse(latest.updatedAt) : NaN;
    for (const [id, { value, at, was, tried }] of this.unsent) {
      const now = there[id] ?? null;
      const ours = sameAnswer(now, was) || tried.some((one) => sameAnswer(now, one));
      if (sameAnswer(now, value) || (!ours && changedAt > at)) this.unsent.delete(id);
    }
    this.known = there;
    this.revision = latest?.revision;
    this.fresh = true;
    this.store();
  }

  /** Forgets the day, sent or not, after all data was deleted. Only call it while nothing is sending. */
  forget() {
    this.unsent.clear();
    this.known = {};
    this.revision = undefined;
    this.fresh = false;
    // The form still shows the old answers, so the next load starts it over.
    this.stale = true;
    this.store();
    this.report({ state: 'idle' });
  }

  /** Says there's nothing to report, once a screen shows this day anew. */
  settle() {
    if (!this.busy) this.report({ state: 'idle' });
  }

  /** Sends whatever is waiting. Also the "Try again" action after a failure. */
  flush(quietly = false): Promise<void> {
    if (this.running) return this.running;
    if (!this.unsent.size) return Promise.resolve();
    if (!quietly) this.report({ state: 'saving' });
    // Cleared before the last status goes out, so whoever hears it finds the saver at rest.
    this.running = this.sendAll().then((status) => {
      this.running = null;
      this.report(status);
    });
    return this.running;
  }

  private async sendAll(): Promise<SaveStatus> {
    let conflicts = 0;
    while (this.unsent.size) {
      try {
        if (!this.fresh) await this.catchUp();
        if (this.unsent.size) await this.send();
      } catch (error) {
        // The day or its questions changed somewhere else. Read both again, once.
        if (statusOf(error) === 409 && !conflicts++) {
          this.fresh = false;
          continue;
        }
        this.fresh = false;
        const kept = this.store();
        if (kept && isTemporary(error)) return { state: 'waiting' };
        return {
          state: 'error',
          message: error instanceof Error && error.message ? error.message : 'Not saved. Try again.',
        };
      }
    }
    return { state: 'saved' };
  }

  private async catchUp() {
    const [fields, latest] = await Promise.all([this.calls.fields(), this.calls.read(this.date)]);
    const shown = this.answers();
    this.fit(fields);
    this.take(latest);
    if (!sameAnswers(shown, this.answers())) this.stale = true;
  }

  private async send() {
    const batch = new Map(this.unsent);
    const left = { ...this.known };
    for (const [id, entry] of batch) {
      if (entry.value === null) delete left[id];
      else left[id] = entry.value;
      if (!entry.tried.some((one) => sameAnswer(one, entry.value))) entry.tried.push(entry.value);
    }
    this.store();
    if (Object.keys(left).length) {
      const answers = Object.fromEntries([...batch].map(([id, { value, unit }]) => [id, withUnit(value, unit)]));
      this.revision = await this.calls.save(this.date, answers, this.revision);
    } else {
      // The last answer was taken back: a day can't be saved empty, so remove it instead.
      if (this.revision) await this.calls.clear(this.date, this.revision);
      this.revision = undefined;
    }
    this.known = left;
    for (const [id, entry] of batch) {
      const current = this.unsent.get(id);
      if (current === entry) this.unsent.delete(id);
      // Answered again meanwhile, on top of what was just saved.
      else if (current) this.unsent.set(id, { ...current, was: entry.value, tried: [] });
    }
    this.store();
  }

  private store() {
    return this.keep(Object.fromEntries(this.unsent));
  }

  private report(status: SaveStatus) {
    this.status = status;
    this.onStatus(status);
  }
}
