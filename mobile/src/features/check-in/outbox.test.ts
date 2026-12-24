import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CheckInField, CheckInSettings, SavedAnswer } from '../../lib/types.ts';
import { inUnit, type Answer, type Answers, type Sent } from './answers.ts';
import { CheckInOutbox, type PhoneFiles } from './outbox.ts';
import type { CheckInApi } from './saver.ts';

const field = (id: string, kind: CheckInField['kind'], unit: string | null = null): CheckInField => ({
  id,
  label: id,
  kind,
  scoreLabels: null,
  systemKey: null,
  unit,
  position: 0,
});

type Day = { answers: Answers; version: number; at: number };

/** A pretend server with a clock, and a connection that can be cut before or after a save lands. */
function world() {
  const days = new Map<string, Day>();
  let fields = [field('energy', 'score'), field('dizzy', 'score'), field('water', 'number', 'L')];
  let clock = Date.parse('2026-12-21T09:00:00Z');
  let connection: 'on' | 'off' | 'drops answers' = 'on';
  let sent = 0;

  const reach = () => {
    if (connection === 'off') throw Object.assign(new Error('No connection.'), { status: 0 });
  };
  const write = (date: string, answers: Answers) => {
    const day = days.get(date);
    const merged = Object.entries({ ...day?.answers, ...answers }).filter(([, value]) => value !== null);
    days.set(date, { answers: Object.fromEntries(merged), version: (day?.version ?? 0) + 1, at: clock });
  };
  /** Stores a number in the question's own unit, like parseCheckInAnswer on the real server. */
  const stored = (id: string, value: Sent): Answer =>
    typeof value === 'object' && value && 'number' in value
      ? inUnit(value.number, value.unit, fields.find((one) => one.id === id)?.unit ?? null)
      : value;
  const revision = (date: string) => (days.has(date) ? `r${days.get(date)!.version}` : undefined);
  const saved = (id: string, value: Answer): SavedAnswer =>
    fields.find((one) => one.id === id)?.kind === 'number'
      ? { kind: 'number', number: value as number }
      : { kind: 'score', score: value as number };

  const api: CheckInApi = {
    fields: async () => (reach(), fields),
    read: async (date) => {
      reach();
      const day = days.get(date);
      if (!day) return null;
      return {
        date,
        revision: revision(date)!,
        updatedAt: new Date(day.at).toISOString(),
        answers: Object.fromEntries(Object.entries(day.answers).map(([id, value]) => [id, saved(id, value)])),
      };
    },
    save: async (date, answers, given) => {
      reach();
      const unknown = Object.keys(answers).some((id) => !fields.some((one) => one.id === id));
      if (unknown || given !== revision(date)) throw Object.assign(new Error('Changed.'), { status: 409 });
      sent++;
      write(date, Object.fromEntries(Object.entries(answers).map(([id, value]) => [id, stored(id, value)])));
      if (connection === 'drops answers') throw Object.assign(new Error('No connection.'), { status: 0 });
      return revision(date)!;
    },
    clear: async (date, given) => {
      reach();
      if (given !== revision(date)) throw Object.assign(new Error('Changed.'), { status: 409 });
      days.delete(date);
    },
  };

  let unsent: string | null = null;
  let copy: string | null = null;
  const disk = { full: false };
  const files: PhoneFiles = {
    readUnsent: () => [unsent],
    writeUnsent: (text) => {
      if (disk.full) throw new Error('No space.');
      unsent = text;
    },
    readCopy: () => copy,
    writeCopy: (text) => void (copy = text),
  };

  return {
    disk,
    files,
    outbox: new CheckInOutbox(api, files),
    listening: (onDay: (date: string, has: boolean) => void) => new CheckInOutbox(api, files, onDay),
    /** Closes the app and opens it again: only what's on the phone is left. */
    reopen: () => new CheckInOutbox(api, files),
    go: (next: typeof connection) => void (connection = next),
    later: (minutes = 10) => void (clock += minutes * 60_000),
    onWebsite: write,
    setFields: (next: CheckInField[]) => void (fields = next),
    server: (date: string) => days.get(date)?.answers,
    get sent() {
      return sent;
    },
    get stored() {
      return unsent;
    },
    now: () => clock,
  };
}

const DAY = '2026-12-21';

/** The saver takes the time from the phone, so let the phone follow the pretend clock. */
const inStep = (t: { mock: { method: typeof import('node:test').mock.method } }, w: { now: () => number }) =>
  t.mock.method(Date, 'now', () => w.now());

test('answers given offline survive closing the app, and are sent when it can', async () => {
  const w = world();
  w.go('off');
  await w.outbox.open(DAY).save('energy', 3);
  await w.outbox.open('2026-12-20').save('energy', 2);
  assert.deepEqual(w.outbox.getState().statuses[DAY], { state: 'waiting' });

  const next = w.reopen();
  assert.deepEqual(next.getState().waiting, ['2026-12-20', DAY]);
  assert.deepEqual(next.open(DAY).answers(), { energy: 3 });
  await next.start();
  assert.equal(next.getState().waiting.length, 2);

  w.go('on');
  await next.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 3 });
  assert.deepEqual(w.server('2026-12-20'), { energy: 2 });
  assert.deepEqual(next.getState().waiting, []);
  assert.equal(next.getState().delivered, 2);
  assert.equal(w.stored, null);
});

test('questions answered only on the website are left alone', async () => {
  const w = world();
  w.go('off');
  await w.outbox.open(DAY).save('energy', 3);
  w.onWebsite(DAY, { dizzy: 5 });
  w.go('on');
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 3, dizzy: 5 });
  assert.equal(w.outbox.open(DAY).stale, true);
});

test('for a question answered in both places, the newer answer stays', async (t) => {
  const w = world();
  inStep(t, w);
  w.go('off');
  await w.outbox.open(DAY).save('energy', 2);
  w.later();
  w.onWebsite(DAY, { energy: 5 });
  w.go('on');
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 5 });
  assert.equal(w.outbox.open(DAY).stale, true);

  w.go('off');
  w.onWebsite(DAY, { energy: 4 });
  w.later();
  await w.outbox.open(DAY).save('energy', 1);
  w.go('on');
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 1 });
});

test('a save whose reply got lost is not mistaken for a change on the website', async (t) => {
  const w = world();
  inStep(t, w);
  const saver = w.outbox.open(DAY);
  await saver.save('dizzy', 1);
  w.go('drops answers');
  const first = saver.save('energy', 3);
  // Tapped again before the server stored the first one.
  const second = saver.save('energy', 4);
  w.later(1);
  await Promise.all([first, second]);
  assert.equal(saver.status.state, 'waiting');
  w.go('on');
  await w.reopen().start();
  assert.deepEqual(w.server(DAY), { dizzy: 1, energy: 4 });

  // The same answer again needs no second save.
  w.go('drops answers');
  const other = w.reopen().open('2026-12-20');
  await other.save('energy', 2);
  w.go('on');
  const before = w.sent;
  await other.flush();
  assert.equal(other.status.state, 'saved');
  assert.equal(w.sent, before);
});

test('an answer tapped and taken back offline never clears one the phone did not know about', async () => {
  const w = world();
  w.onWebsite(DAY, { energy: 4 });
  w.go('off');
  const saver = w.outbox.open(DAY);
  await saver.save('energy', 2);
  await saver.save('energy', null);
  assert.deepEqual(w.outbox.getState().waiting, []);
  w.go('on');
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 4 });
});

test('questions hidden and units switched while offline are followed', async () => {
  const w = world();
  w.go('off');
  const saver = w.outbox.open(DAY);
  await saver.save('dizzy', 3);
  await saver.save('water', 2, 'L');
  w.setFields([field('energy', 'score'), field('water', 'number', 'oz')]);
  w.go('on');
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { water: 67.63 });
  assert.equal(saver.stale, true);
});

test('an amount typed just before the unit was switched elsewhere is saved as the same amount', async () => {
  const w = world();
  const saver = w.outbox.open(DAY);
  await saver.save('energy', 3);
  w.setFields([field('energy', 'score'), field('water', 'number', 'oz')]);
  await saver.save('water', 1.5, 'L');
  assert.deepEqual(w.server(DAY), { energy: 3, water: 50.72 });
  await saver.save('water', null, 'L');
  assert.deepEqual(w.server(DAY), { energy: 3 });
});

test('nothing is sent after logging out, and it is still there at the next log-in', async () => {
  const w = world();
  w.go('off');
  await w.outbox.open(DAY).save('energy', 3);
  w.outbox.stop();
  w.go('on');
  await w.outbox.sendAll();
  // A typed answer is handed over as the screen closes.
  await w.outbox.open(DAY).save('dizzy', 2);
  assert.equal(w.server(DAY), undefined);
  await w.reopen().start();
  assert.deepEqual(w.server(DAY), { energy: 3, dizzy: 2 });
});

test('when the phone could not keep an answer, it says so', async () => {
  const w = world();
  w.go('off');
  w.disk.full = true;
  const saver = w.outbox.open(DAY);
  await saver.save('energy', 3);
  assert.deepEqual(saver.status, { state: 'error', message: 'No connection.' });
});

test('the form can be shown offline with the questions and answers last seen', async () => {
  const w = world();
  const settings = { fields: [field('energy', 'score')] } as CheckInSettings;
  const saver = w.outbox.open(DAY);
  await saver.save('energy', 3);
  w.outbox.remember(settings, DAY);
  await saver.save('energy', 4);

  const next = w.reopen();
  assert.deepEqual(next.settings, settings);
  assert.deepEqual(next.open(DAY).answers(), { energy: 4 });
  next.forgetCopy();
  assert.equal(w.reopen().settings, null);
});

test('after deleting all data nothing is sent back up, also from days not opened since', async () => {
  const w = world();
  w.go('off');
  await w.outbox.open(DAY).save('energy', 3);
  await w.outbox.open('2026-12-20').save('energy', 2);

  const next = w.reopen();
  const saver = next.open(DAY);
  w.go('on');
  await next.deleteAll(async () => {});
  await next.sendAll();
  assert.equal(w.server(DAY), undefined);
  assert.equal(w.server('2026-12-20'), undefined);
  assert.equal(w.stored, null);
  assert.deepEqual(next.getState().waiting, []);
  assert.deepEqual(saver.answers(), {});

  // The day can be filled in again.
  await saver.save('energy', 5);
  assert.deepEqual(w.server(DAY), { energy: 5 });
});

test('when deleting fails, waiting answers are kept and sent', async () => {
  const w = world();
  w.go('off');
  await w.outbox.open(DAY).save('energy', 3);
  w.go('on');
  await assert.rejects(
    w.outbox.deleteAll(async () => {
      // Given while deleting: it waits.
      await w.outbox.open(DAY).save('dizzy', 2);
      assert.equal(w.server(DAY), undefined);
      throw new Error('No.');
    })
  );
  await w.outbox.sendAll();
  assert.deepEqual(w.server(DAY), { energy: 3, dizzy: 2 });
});

test('says which days have a check-in, also while it waits and after it is taken back', async () => {
  const w = world();
  const has: Record<string, boolean> = {};
  const outbox = w.listening((date, answered) => void (has[date] = answered));
  w.go('off');
  await outbox.open(DAY).save('energy', 3);
  assert.deepEqual(has, { [DAY]: true });

  // The app is opened again, still without a connection.
  const later: Record<string, boolean> = {};
  await w.listening((date, answered) => void (later[date] = answered)).start();
  assert.deepEqual(later, { [DAY]: true });

  w.go('on');
  await outbox.open(DAY).save('energy', null);
  assert.deepEqual(has, { [DAY]: false });
  await outbox.open(DAY).save('energy', 4);
  await outbox.deleteAll(async () => {});
  assert.deepEqual(has, { [DAY]: false });
});
