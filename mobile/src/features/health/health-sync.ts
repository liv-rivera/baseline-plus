import { addDays, localDay } from '../../lib/dates.ts';
import { firstDay, type HealthBatch } from './summarize.ts';

/** `idle` until the phone's own record has been read. `off` means not connected on this phone. */
export type HealthState = {
  phase: 'idle' | 'off' | 'on';
  busy: boolean;
  /** When this phone last sent its days, in milliseconds. */
  lastSyncedAt: number | null;
  /** The last sync found nothing at all, which is also how a refused permission looks. */
  foundNothing: boolean;
  error: string | null;
};

/** Everything the sync needs from outside. `send` throws with `status` when the server answered. */
export type HealthCalls = {
  ask: () => Promise<unknown>;
  /** Asks for anything the app has started reading since this phone connected. True when it asked. */
  askForAdded: () => Promise<boolean>;
  read: (from: string, to: string) => Promise<HealthBatch>;
  connect: () => Promise<unknown>;
  disconnect: () => Promise<unknown>;
  send: (batch: HealthBatch) => Promise<unknown>;
  /** The phone's note that sync is on here: when it last ran, or null when it's off. */
  load: () => Promise<number | null>;
  store: (lastSyncedAt: number | null) => Promise<void>;
  message: (error: unknown) => string;
};

/** The first sync reaches back far enough for the 28-day comparisons and a season of trends. */
export const FIRST_SYNC_DAYS = 90;
/** A Watch can hand over data days late, so every sync reads the past week again. */
export const REPEAT_DAYS = 7;
export const MIN_GAP_MS = 15 * 60_000;

const NOT_IN_BUILD = "This build of the app can't read Apple Health. Everything else still works.";
const STOPPED_ELSEWHERE = 'Apple Health sync was turned off. Connect it again to keep syncing.';

/** Connected but never finished a sync. */
const NEVER = 0;

/** Copies Apple Health to the server: on connect, when the app opens, and on pull to refresh. */
export class HealthSync {
  state: HealthState = {
    phase: 'idle',
    busy: false,
    lastSyncedAt: null,
    foundNothing: false,
    error: null,
  };
  private readonly calls: HealthCalls;
  private readonly now: () => number;
  private readonly listeners = new Set<() => void>();

  constructor(calls: HealthCalls, now: () => number = Date.now) {
    this.calls = calls;
    this.now = now;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = () => this.state;

  private set(change: Partial<HealthState>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  /** Reads the phone's note, then syncs if sync is on. */
  async start() {
    if (this.state.phase !== 'idle') return;
    const last = await this.calls.load().catch(() => null);
    if (this.state.phase !== 'idle') return;
    this.set(last === null ? { phase: 'off' } : { phase: 'on', lastSyncedAt: last || null });
    await this.sync();
  }

  /** Asks for permission, turns sync on and brings in the first 90 days. */
  async connect() {
    if (this.state.busy) return;
    this.set({ busy: true, error: null, foundNothing: false });
    try {
      await this.calls.ask();
      await this.calls.connect();
      await this.calls.store(NEVER);
      this.set({ phase: 'on', lastSyncedAt: null });
      await this.run();
    } catch (error) {
      await this.fail(error);
    } finally {
      this.set({ busy: false });
    }
  }

  /** Runs at most every 15 minutes, unless the person asked for it. */
  async sync({ force = false } = {}) {
    const { phase, busy, lastSyncedAt } = this.state;
    if (phase !== 'on' || busy) return;
    if (!force && lastSyncedAt !== null && this.now() - lastSyncedAt < MIN_GAP_MS) return;
    this.set({ busy: true, error: null });
    try {
      await this.run();
    } catch (error) {
      await this.fail(error);
    } finally {
      this.set({ busy: false });
    }
  }

  /** Stops syncing. Days already saved stay. */
  async disconnect() {
    if (this.state.busy) return;
    this.set({ busy: true, error: null });
    try {
      await this.calls.disconnect();
      await this.turnOff(null);
    } catch (error) {
      this.set({ error: this.calls.message(error) });
    } finally {
      this.set({ busy: false });
    }
  }

  private async run() {
    const now = this.now();
    const today = localDay(new Date(now));
    const { lastSyncedAt } = this.state;
    const earliest = firstDay(today, FIRST_SYNC_DAYS);
    // Anything just asked for is missing from the days already sent, so they're read again.
    const added = lastSyncedAt !== null && (await this.calls.askForAdded().catch(() => false));
    let from = earliest;
    if (lastSyncedAt !== null && !added) {
      const again = addDays(localDay(new Date(lastSyncedAt)), 1 - REPEAT_DAYS);
      if (again > earliest) from = again;
    }
    const batch = await this.calls.read(from, today);
    await this.calls.send(batch);
    const foundNothing = !batch.days.length && !batch.vitals.length && !batch.workouts.length;
    // After an empty first sync, the next one looks at all 90 days again. The person may
    // have just turned the permissions on.
    const last = foundNothing && lastSyncedAt === null ? null : now;
    await this.calls.store(last ?? NEVER);
    this.set({ lastSyncedAt: last, foundNothing });
  }

  private async turnOff(error: string | null) {
    await this.calls.store(null);
    this.set({ phase: 'off', lastSyncedAt: null, foundNothing: false, error });
  }

  private async fail(error: unknown) {
    const { status, message = '' } = (error ?? {}) as { status?: number; message?: string };
    // Turned off on the website, or everything was deleted there.
    if (status === 409) return this.turnOff(STOPPED_ELSEWHERE);
    // Apple only lets an app read Health when it was built with the HealthKit entitlement.
    if (/entitlement/i.test(message)) return this.turnOff(NOT_IN_BUILD);
    // The app was reinstalled. The phone's note outlives it, Apple's permission doesn't.
    if (/not determined/i.test(message)) return this.turnOff(null);
    this.set({ error: this.calls.message(error) });
  }
}
