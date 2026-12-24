import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SavedCheckIn } from '../../lib/types.ts';
import type { Answer, Sent } from './answers.ts';
import { CheckInSaver, type SaveStatus } from './saver.ts';

/** A pretend server that keeps one day and refuses stale revisions, like the real one. */
function server(start: Record<string, Sent> | null = null) {
  let answers = start;
  let version = start ? 1 : 0;
  const log: string[] = [];
  const conflict = () => Object.assign(new Error('Changed elsewhere.'), { status: 409 });
  const current = () => (answers ? `r${version}` : undefined);
  return {
    log,
    fail: false,
    get answers() {
      return answers;
    },
    editElsewhere(next: Record<string, Answer>) {
      answers = { ...answers, ...next };
      version++;
    },
    day: (): SavedCheckIn | null =>
      answers && {
        date: '2026-12-21',
        revision: current()!,
        answers: Object.fromEntries(Object.keys(answers).map((id) => [id, { kind: 'score', score: 1 }])),
      },
    async fields() {
      log.push('fields');
      return ['energy', 'dizzy'].map((id, position) => ({
        id,
        label: id,
        kind: 'score' as const,
        scoreLabels: null,
        systemKey: null,
        unit: null,
        position,
      }));
    },
    async read() {
      log.push('read');
      return this.day();
    },
    async save(_date: string, batch: Record<string, Sent>, revision?: string) {
      log.push(`save ${Object.keys(batch).join(',')}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (this.fail) throw new Error('Offline.');
      if (revision !== current()) throw conflict();
      const next = { ...answers, ...batch };
      answers = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== null));
      version++;
      return current()!;
    },
    async clear(_date: string, revision: string) {
      log.push('clear');
      if (revision !== current()) throw conflict();
      answers = null;
    },
  };
}

function setup(start: Record<string, Answer> | null = null) {
  const api = server(start);
  const statuses: SaveStatus[] = [];
  const saver = new CheckInSaver('2026-12-21', api.day(), api, (status) => statuses.push(status));
  return { api, saver, statuses, last: () => statuses[statuses.length - 1] };
}

test('answers given during a save go together in the next one', async () => {
  const { api, saver, last } = setup();
  const first = saver.save('energy', 3);
  void saver.save('energy', 4);
  void saver.save('dizzy', 2);
  await first;
  assert.deepEqual(api.log, ['save energy', 'save energy,dizzy']);
  assert.deepEqual(api.answers, { energy: 4, dizzy: 2 });
  assert.equal(last().state, 'saved');
});

test('an edit made elsewhere is kept', async () => {
  const { api, saver } = setup({ energy: 2 });
  api.editElsewhere({ dizzy: 5 });
  await saver.save('energy', 4);
  assert.deepEqual(api.answers, { energy: 4, dizzy: 5 });
  assert.deepEqual(api.log, ['save energy', 'fields', 'read', 'save energy']);
  assert.equal(saver.stale, true);
});

test('taking back the last answer clears the day, and it can be filled in again', async () => {
  const { api, saver } = setup({ energy: 2 });
  await saver.save('energy', null);
  assert.equal(api.answers, null);
  await saver.save('energy', 5);
  assert.deepEqual(api.answers, { energy: 5 });
});

test('an empty note counts as no answer', async () => {
  const { api, saver, last } = setup();
  await saver.save('notes', { tags: [], note: '  ' });
  assert.deepEqual(api.log, []);
  assert.equal(last().state, 'saved');
});

test('a failed save says so and keeps the answer for the next try', async () => {
  const { api, saver, last } = setup();
  api.fail = true;
  await saver.save('energy', 3);
  assert.deepEqual(last(), { state: 'error', message: 'Offline.' });
  api.fail = false;
  await saver.flush();
  assert.deepEqual(api.answers, { energy: 3 });
  assert.equal(last().state, 'saved');
});

test('an answer waiting for a question that was hidden no longer holds up the rest', async () => {
  const { api, saver, last } = setup();
  api.fail = true;
  await saver.save('energy', 3);
  await saver.save('pain', 2);
  assert.equal(last().state, 'error');
  api.fail = false;
  await saver.flush();
  assert.deepEqual(api.answers, { energy: 3 });
  assert.equal(last().state, 'saved');
  assert.equal(saver.stale, true);
});
