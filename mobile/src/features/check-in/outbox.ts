import type { CheckInSettings } from '../../lib/types.ts';
import type { Answers } from './answers.ts';
import { CheckInSaver, type CheckInApi, type SaveStatus, type Unsent } from './saver.ts';

/** Storage on the phone. Any of these may throw. */
export type PhoneFiles = {
  /** Versions of the unsent answers, the newest first. One may be cut off halfway. */
  readUnsent: () => (string | null)[];
  writeUnsent: (text: string | null) => void;
  readCopy: () => string | null;
  writeCopy: (text: string | null) => void;
};

type UnsentDays = Record<string, Record<string, Unsent>>;
type DayCopy = { date: string; revision?: string; answers: Answers };
type Copy = { settings: CheckInSettings; days: DayCopy[] };

/** How many days the phone keeps a copy of. */
const COPIED_DAYS = 14;

export type OutboxState = {
  /** Days with answers that haven't been sent, oldest first. */
  waiting: string[];
  /** Goes up when answers that had to wait have been sent. */
  delivered: number;
  statuses: Record<string, SaveStatus>;
};

const parse = <T>(text: string | null): T | null => {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
};

/**
 * Every check-in on this phone for one account. It has one saver for each day, so a day that's
 * open on screen and the sending in the background never get in each other's way.
 */
export class CheckInOutbox {
  private state: OutboxState;
  private readonly listeners = new Set<() => void>();
  private readonly savers = new Map<string, CheckInSaver>();
  private readonly days: UnsentDays;
  /** Days whose answers couldn't be sent the first time. */
  private readonly waited: Set<string>;
  private copied: Copy | null;
  private active = true;
  private paused = false;
  private sending: Promise<void> | null = null;
  private readonly calls: CheckInApi;
  private readonly files: PhoneFiles;
  private readonly onDay: (date: string, has: boolean) => void;

  /** `onDay` hears whether a day has a check-in, sent or still waiting here. */
  constructor(calls: CheckInApi, files: PhoneFiles, onDay: (date: string, has: boolean) => void = () => {}) {
    this.files = files;
    this.onDay = onDay;
    this.days = this.readUnsent();
    this.copied = this.readCopy();
    const waiting = Object.keys(this.days).sort();
    this.waited = new Set(waiting);
    this.state = {
      waiting,
      delivered: 0,
      statuses: Object.fromEntries(waiting.map((date) => [date, { state: 'waiting' }])),
    };
    this.calls = {
      fields: () => this.whileActive(calls.fields),
      read: (date) => this.whileActive(() => calls.read(date)),
      save: (date, answers, revision) => this.whileActive(() => calls.save(date, answers, revision)),
      clear: (date, revision) => this.whileActive(() => calls.clear(date, revision)),
    };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  start() {
    this.active = true;
    this.state.waiting.forEach((date) => this.tell(date));
    return this.sendAll();
  }

  /** After logging out nothing may go out any more: it could end up in the next person's account. */
  stop() {
    this.active = false;
  }

  /** The saver for a day, with whatever this phone still has to send for it. */
  open(date: string): CheckInSaver {
    let saver = this.savers.get(date);
    if (!saver) {
      saver = new CheckInSaver(date, undefined, this.calls, (status) => this.heard(date, status), {
        unsent: this.days[date],
        keep: (unsent) => this.keep(date, unsent),
      });
      const day = this.copied?.days.find((one) => one.date === date);
      if (day) saver.useCopy(day);
      this.savers.set(date, saver);
    }
    return saver;
  }

  /** Sends every day that has something waiting, and stops at the first sign that it's no use yet. */
  sendAll(): Promise<void> {
    this.sending ??= (async () => {
      for (const date of this.state.waiting) {
        if (!this.active) return;
        const saver = this.open(date);
        await saver.flush(true);
        if (saver.status.state === 'waiting') return;
      }
    })().finally(() => {
      this.sending = null;
    });
    return this.sending;
  }

  /** The questions as last seen, for when the server can't be reached. */
  get settings() {
    return this.copied?.settings ?? null;
  }

  /** Keeps the questions and a day for the next time there's no connection. */
  remember(settings: CheckInSettings, date: string) {
    this.copied = { settings, days: this.copied?.days ?? [] };
    this.copyDay(date);
    this.tell(date);
  }

  /** Clears the copies when someone logs out. Unsent answers stay for their next log-in. */
  forgetCopy() {
    this.copied = null;
    this.writeCopy();
  }

  /**
   * Runs `deleteOnServer` with nothing on its way, then forgets every answer on this phone, so
   * none of them is sent back up. When it fails, the answers stay and sending goes on.
   */
  async deleteAll<T>(deleteOnServer: () => Promise<T>): Promise<T> {
    this.paused = true;
    try {
      await Promise.all([...this.savers.values()].filter((saver) => saver.sending).map((saver) => saver.flush()));
      const result = await deleteOnServer();
      // Days no one opened since the app started have no saver yet.
      for (const date of Object.keys(this.days)) this.open(date);
      this.waited.clear();
      this.savers.forEach((saver, date) => {
        saver.forget();
        this.tell(date);
      });
      if (this.copied) this.copied = { ...this.copied, days: [] };
      this.writeCopy();
      return result;
    } finally {
      this.paused = false;
    }
  }

  private async whileActive<T>(call: () => Promise<T>): Promise<T> {
    const notNow = () => Object.assign(new Error('Not sending now.'), { status: 401 });
    if (!this.active || this.paused) throw notNow();
    const result = await call();
    if (!this.active) throw notNow();
    return result;
  }

  private heard(date: string, status: SaveStatus) {
    if (status.state === 'waiting') this.waited.add(date);
    if (status.state === 'saved') this.copyDay(date);
    if (status.state === 'saved' || status.state === 'waiting') this.tell(date);
    // Answers from an earlier time the app was open were waiting from the start.
    const delivered = status.state === 'saved' && this.waited.delete(date);
    this.set({
      statuses: { ...this.state.statuses, [date]: status },
      delivered: this.state.delivered + (delivered ? 1 : 0),
    });
  }

  private tell(date: string) {
    if (this.active) this.onDay(date, Object.keys(this.open(date).answers()).length > 0);
  }

  private copyDay(date: string) {
    if (!this.copied || !this.active) return;
    const others = this.copied.days.filter((day) => day.date !== date);
    const day = { date, ...this.open(date).copy() };
    this.copied = { ...this.copied, days: [day, ...others].slice(0, COPIED_DAYS) };
    this.writeCopy();
  }

  private keep(date: string, unsent: Record<string, Unsent>) {
    if (Object.keys(unsent).length) this.days[date] = unsent;
    else delete this.days[date];
    const waiting = Object.keys(this.days).sort();
    if (waiting.join() !== this.state.waiting.join()) this.set({ waiting });
    try {
      this.files.writeUnsent(waiting.length ? JSON.stringify(this.days) : null);
      return true;
    } catch {
      return false;
    }
  }

  private readUnsent(): UnsentDays {
    try {
      for (const text of this.files.readUnsent()) {
        const days = parse<UnsentDays>(text);
        if (days) return days;
      }
    } catch {
      // Nothing readable on the phone.
    }
    return {};
  }

  private readCopy() {
    try {
      return parse<Copy>(this.files.readCopy());
    } catch {
      return null;
    }
  }

  private writeCopy() {
    try {
      this.files.writeCopy(this.copied && JSON.stringify(this.copied));
    } catch {
      // Without a copy, the form needs a connection.
    }
  }

  private set(change: Partial<OutboxState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
