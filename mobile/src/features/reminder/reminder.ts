import { addDays, localDay } from '../../lib/dates.ts';

export type Clock = { hour: number; minute: number };
export type Reminder = Clock & { day: string };

/** What the phone remembers for one account while the reminder is on. */
export type SavedReminder = Clock & {
  /** The last day that needs no reminder any more: checked in, or already reminded. */
  doneOn: string | null;
  /** The first reminder waiting on the phone, "2026-12-21 20:00". */
  next: string | null;
};

/** `idle` until the phone's note has been read. `blocked` means on, but iOS won't show it. */
export type ReminderState = {
  phase: 'idle' | 'off' | 'on' | 'blocked';
  time: Clock | null;
  /** When the next one comes. */
  next: Reminder | null;
  error: string | null;
};

/** Everything the reminder needs from the phone. */
export type ReminderPhone = {
  permission: () => Promise<'granted' | 'denied' | 'undetermined'>;
  /** Shows iOS's own question. */
  ask: () => Promise<unknown>;
  /** Makes these the only reminders waiting. */
  replace: (reminders: Reminder[]) => Promise<void>;
  /** Takes reminders already shown off the lock screen. */
  dismiss: () => Promise<void>;
  load: () => Promise<SavedReminder | null>;
  store: (saved: SavedReminder | null) => Promise<void>;
};

/**
 * iOS can't check anything when a repeating notification comes up, so each day gets its own and
 * a day with a check-in loses it. Opening the app tops them up. Someone who stays away this long
 * stops being reminded until they come back.
 */
export const DAYS_AHEAD = 14;

const FAILED = "That didn't work. Please try again.";

const two = (n: number) => String(n).padStart(2, '0');
const moment = ({ day, hour, minute }: Reminder) => `${day} ${two(hour)}:${two(minute)}`;

/** One reminder a day from today on, leaving out today when it's done or the time has passed. */
export function planReminders(now: Date, time: Clock, doneOn: string | null): Reminder[] {
  const today = localDay(now);
  const current = moment({ day: today, hour: now.getHours(), minute: now.getMinutes() });
  return Array.from({ length: DAYS_AHEAD }, (_, i) => ({ ...time, day: addDays(today, i) })).filter(
    (reminder) => moment(reminder) > current && reminder.day !== doneOn
  );
}

/** The daily check-in reminder on this phone, for one account. */
export class CheckInReminder {
  state: ReminderState = { phase: 'idle', time: null, next: null, error: null };
  private saved: SavedReminder | null = null;
  private doneOn: string | null = null;
  private stopped = false;
  /** Changes run one after another, so quick turns of the time wheel can't cross. */
  private work: Promise<void> = Promise.resolve();
  private latest = 0;
  private readonly phone: ReminderPhone;
  private readonly now: () => Date;
  private readonly listeners = new Set<() => void>();

  constructor(phone: ReminderPhone, now: () => Date = () => new Date()) {
    this.phone = phone;
    this.now = now;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = () => this.state;

  private set(change: Partial<ReminderState>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  /** Runs when the app opens or comes back to the front. */
  refresh() {
    this.stopped = false;
    return this.run(async () => {
      if (this.state.phase === 'idle') {
        this.saved = await this.phone.load();
        this.doneOn ??= this.saved?.doneOn ?? null;
      }
      await this.phone.dismiss();
      await this.settle();
    });
  }

  turnOn(time: Clock) {
    return this.run(async () => {
      if ((await this.phone.permission()) === 'undetermined') await this.phone.ask();
      this.saved = { ...time, doneOn: this.doneOn, next: null };
      await this.settle();
    });
  }

  setTime({ hour, minute }: Clock) {
    if (!this.saved) return Promise.resolve();
    // Shown at once, so the time wheel never jumps back while the phone catches up.
    this.set({ time: { hour, minute } });
    const change = ++this.latest;
    return this.run(async () => {
      if (change !== this.latest || !this.saved) return;
      this.noteSent();
      this.saved = { ...this.saved, hour, minute };
      await this.settle();
    });
  }

  turnOff() {
    return this.run(async () => {
      this.saved = null;
      await this.settle();
    });
  }

  /** Called whenever the app learns that a day has a check-in, or that its last answer was taken back. */
  checkedIn(day: string, has = true) {
    if (day !== localDay(this.now())) return Promise.resolve();
    const doneOn = has ? day : null;
    if (doneOn === this.doneOn) return Promise.resolve();
    this.doneOn = doneOn;
    return this.run(async () => {
      // Before the note is read there's nothing to change: refresh() picks this up.
      if (this.state.phase === 'idle' || !this.saved) return;
      if (has) await this.phone.dismiss();
      await this.settle();
    });
  }

  /** Logged out: nothing may turn up for an account that isn't on this phone any more. */
  stop() {
    this.stopped = true;
    this.work = this.work.then(() => (this.stopped ? this.phone.replace([]) : undefined)).catch(() => {});
    return this.work;
  }

  /** A reminder whose time has passed was shown, so a later time picked today starts tomorrow. */
  private noteSent() {
    const next = this.saved?.next;
    const now = this.now();
    const today = localDay(now);
    const current = moment({ day: today, hour: now.getHours(), minute: now.getMinutes() });
    if (next?.startsWith(today) && next <= current) this.doneOn = today;
  }

  /** Brings the phone's waiting reminders and its note in line with `saved`. */
  private async settle() {
    const permission = this.saved ? await this.phone.permission() : null;
    // The app was reinstalled. The phone's note outlives it, Apple's permission doesn't.
    if (permission === 'undetermined') this.saved = null;
    if (!this.saved) {
      await this.phone.store(null);
      await this.phone.replace([]);
      this.set({ phase: 'off', time: null, next: null, error: null });
      return;
    }
    this.noteSent();
    const { hour, minute } = this.saved;
    const blocked = permission === 'denied';
    const plan = blocked ? [] : planReminders(this.now(), { hour, minute }, this.doneOn);
    this.saved = { hour, minute, doneOn: this.doneOn, next: plan.length ? moment(plan[0]) : null };
    await this.phone.replace(plan);
    await this.phone.store(this.saved);
    this.set({
      phase: blocked ? 'blocked' : 'on',
      time: { hour, minute },
      next: plan[0] ?? null,
      error: null,
    });
  }

  private run(change: () => Promise<void>) {
    this.work = this.work
      .then(() => (this.stopped ? undefined : change()))
      .catch(() => this.set({ error: FAILED }));
    return this.work;
  }
}
