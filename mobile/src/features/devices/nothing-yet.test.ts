import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nothingYet } from './nothing-yet.ts';

const summary = {
  latestMetricsDate: null,
  vitals: { hrv: null, restingHeartRate: null, sleepMinutes: null },
  checkIn: null,
};
const progress = { checkIns: 0 };
const none = { connections: [], ouraAvailable: true };
const oura = {
  connections: [{ provider: 'oura' as const, needsReconnect: false, lastSyncedAt: null, problem: null }],
  ouraAvailable: true,
};

test('an empty account with nothing connected', () => {
  assert.equal(nothingYet(summary, progress, none, 'off'), true);
  assert.equal(nothingYet(summary, progress, none, null), true);
});

test('any data, check-in or connection is something', () => {
  assert.equal(nothingYet({ ...summary, latestMetricsDate: '2026-12-01' }, progress, none, 'off'), false);
  const reading = { value: 40 } as never;
  assert.equal(nothingYet({ ...summary, vitals: { ...summary.vitals, hrv: reading } }, progress, none, 'off'), false);
  assert.equal(nothingYet(summary, { checkIns: 1 }, none, 'off'), false);
  assert.equal(nothingYet(summary, progress, oura, 'off'), false);
  assert.equal(nothingYet(summary, progress, none, 'on'), false);
});

test('waits until everything has loaded', () => {
  assert.equal(nothingYet(null, progress, none, 'off'), false);
  assert.equal(nothingYet(summary, null, none, 'off'), false);
  assert.equal(nothingYet(summary, progress, null, 'off'), false);
  assert.equal(nothingYet(summary, progress, none, 'idle'), false);
});
