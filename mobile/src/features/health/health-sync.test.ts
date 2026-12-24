import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HealthSync, MIN_GAP_MS, type HealthCalls } from './health-sync.ts';
import type { HealthBatch } from './summarize.ts';

const empty: HealthBatch = { days: [], vitals: [], workouts: [] };
const some: HealthBatch = {
  ...empty,
  days: [{ date: '2026-12-20', steps: 1, moveCalories: null, restMinutes: null, breatheMinutes: null }],
};

function setUp(saved: number | null, overrides: Partial<HealthCalls> = {}) {
  const clock = { now: new Date('2026-12-20T09:00:00').getTime() };
  const store = { saved };
  const reads: string[] = [];
  const log: string[] = [];
  const sync = new HealthSync(
    {
      ask: async () => log.push('ask'),
      askForAdded: async () => false,
      connect: async () => log.push('connect'),
      disconnect: async () => log.push('disconnect'),
      read: async (from, to) => {
        reads.push(`${from} ${to}`);
        return some;
      },
      send: async () => log.push('send'),
      load: async () => store.saved,
      store: async (last) => {
        store.saved = last;
      },
      message: () => 'Try again.',
      ...overrides,
    },
    () => clock.now
  );
  return { sync, clock, store, reads, log };
}

const failing = (error: unknown) => async () => {
  throw error;
};

test('stays off, reading nothing, until it is connected', async () => {
  const { sync, reads } = setUp(null);
  await sync.start();
  assert.equal(sync.state.phase, 'off');
  await sync.sync({ force: true });
  assert.deepEqual(reads, []);
});

test('connecting asks first, then brings in 90 days', async () => {
  const { sync, clock, store, reads, log } = setUp(null);
  await sync.start();
  await sync.connect();
  assert.deepEqual(log, ['ask', 'connect', 'send']);
  assert.deepEqual(reads, ['2026-09-22 2026-12-20']);
  assert.equal(store.saved, clock.now);
  assert.deepEqual(sync.state, {
    phase: 'on',
    busy: false,
    lastSyncedAt: clock.now,
    foundNothing: false,
    error: null,
  });
});

test('reads all 90 days again after asking for something new', async () => {
  const saved = new Date('2026-12-18T09:00:00').getTime();
  const { sync, reads } = setUp(saved, { askForAdded: async () => true });
  await sync.start();
  assert.deepEqual(reads, ['2026-09-22 2026-12-20']);
  // If the question itself fails, the usual sync still runs.
  const failed = setUp(saved, { askForAdded: failing(new Error('no')) });
  await failed.sync.start();
  assert.deepEqual(failed.reads, ['2026-12-12 2026-12-20']);
});

test('opening the app syncs the past week again, at most every 15 minutes', async () => {
  const { sync, clock, reads } = setUp(new Date('2026-12-18T09:00:00').getTime());
  await sync.start();
  assert.deepEqual(reads, ['2026-12-12 2026-12-20']);
  await sync.sync();
  assert.equal(reads.length, 1);
  await sync.sync({ force: true });
  assert.equal(reads.length, 2);
  clock.now += MIN_GAP_MS;
  await sync.sync();
  assert.deepEqual(reads.slice(1), ['2026-12-14 2026-12-20', '2026-12-14 2026-12-20']);
});

test('never reaches back further than 90 days', async () => {
  const { sync, reads } = setUp(new Date('2026-01-01T09:00:00').getTime());
  await sync.start();
  assert.deepEqual(reads, ['2026-09-22 2026-12-20']);
});

test('an empty first sync says so and looks at every day next time', async () => {
  const { sync, reads } = setUp(null, {
    read: async (from) => {
      reads.push(from);
      return empty;
    },
  });
  await sync.start();
  await sync.connect();
  assert.equal(sync.state.foundNothing, true);
  assert.equal(sync.state.lastSyncedAt, null);
  await sync.sync();
  assert.deepEqual(reads, ['2026-09-22', '2026-09-22']);
});

test('a lost connection keeps sync on and shows the message', async () => {
  const last = new Date('2026-12-18T09:00:00').getTime();
  const { sync, store } = setUp(last, { send: failing(new Error('offline')) });
  await sync.start();
  assert.equal(sync.state.phase, 'on');
  assert.equal(sync.state.error, 'Try again.');
  assert.equal(sync.state.busy, false);
  assert.equal(store.saved, last);
});

test('turns itself off when it was stopped on the website', async () => {
  const { sync, store } = setUp(1, { send: failing({ status: 409 }) });
  await sync.start();
  assert.equal(sync.state.phase, 'off');
  assert.match(sync.state.error ?? '', /turned off/);
  assert.equal(store.saved, null);
});

test('a build without Apple Health access says so and stays off', async () => {
  const { sync, log } = setUp(null, {
    ask: failing(new Error('Missing com.apple.developer.healthkit entitlement.')),
  });
  await sync.start();
  await sync.connect();
  assert.equal(sync.state.phase, 'off');
  assert.match(sync.state.error ?? '', /This build/);
  assert.deepEqual(log, []);
});

test('offers to connect again after a reinstall', async () => {
  const { sync } = setUp(1, { read: failing(new Error('Authorization not determined')) });
  await sync.start();
  assert.equal(sync.state.phase, 'off');
  assert.equal(sync.state.error, null);
});

test('stopping forgets the phone note, but only once the server agrees', async () => {
  const { sync, store, log } = setUp(1);
  await sync.start();
  await sync.disconnect();
  assert.equal(sync.state.phase, 'off');
  assert.equal(store.saved, null);
  assert.equal(log.at(-1), 'disconnect');

  const offline = setUp(1, { disconnect: failing(new Error('offline')) });
  await offline.sync.start();
  await offline.sync.disconnect();
  assert.equal(offline.sync.state.phase, 'on');
  assert.equal(offline.sync.state.error, 'Try again.');
});
