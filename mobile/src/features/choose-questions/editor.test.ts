import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CheckInField, CheckInQuestions } from '../../lib/types.ts';
import { QuestionsEditor, type QuestionsApi } from './editor.ts';

const field = (id: string): CheckInField => ({ id, label: id, kind: 'score', scoreLabels: null, unit: null, position: 0, systemKey: null });
const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

/** A pretend server that, like the real one, refuses an order that doesn't name every question. */
function setup() {
  let fields = ['a', 'b', 'c'];
  let hidden: string[] = [];
  const log: string[] = [];
  const server = { fail: false, addElsewhere: (id: string) => void (fields = [...fields, id]) };
  const now = (): CheckInQuestions => ({
    fields: fields.map(field),
    hidden: hidden.map(field),
    starterSets: [],
    faces: [],
    limits: { label: 40, scoreLabel: 80, unit: 12 },
  });
  const step = async (name: string) => {
    log.push(name);
    await pause();
    if (server.fail) throw new Error('Offline.');
  };
  const calls: QuestionsApi = {
    read: async () => {
      log.push('read');
      await pause();
      return now();
    },
    order: async (ids) => {
      await step(`order ${ids.join('')}`);
      if ([...ids].sort().join() !== [...fields].sort().join()) throw new Error('Changed elsewhere.');
      fields = ids;
      return { ...now(), message: 'Order saved.' };
    },
    setHidden: async (id, hide) => {
      await step(`${hide ? 'hide' : 'show'} ${id}`);
      fields = hide ? fields.filter((f) => f !== id) : [...fields, id];
      hidden = hide ? [...hidden, id] : hidden.filter((f) => f !== id);
      return { ...now(), message: `${id} changed.` };
    },
    edit: async (id, { label }) => {
      await step(`edit ${id}`);
      if (label) fields = fields.map((f) => (f === id ? label : f));
      return { ...now(), message: 'Saved.' };
    },
    countAnswers: async (id) => {
      await step(`count ${id}`);
      return 3;
    },
    remove: async (id) => {
      await step(`delete ${id}`);
      hidden = hidden.filter((f) => f !== id);
      return { ...now(), message: 'Deleted.' };
    },
    add: async ({ label }) => {
      await step(`add ${label}`);
      fields = [...fields, label];
      return { ...now(), message: `Added ${label}.` };
    },
    addSet: async (id) => {
      await step(`set ${id}`);
      return { ...now(), message: 'Added.' };
    },
  };
  const editor = new QuestionsEditor(calls, () => {}, (error) => (error as Error).message);
  const shown = () => editor.state.questions?.fields.map((f) => f.id).join('');
  return { editor, server, log, shown, saved: () => fields.join('') };
}

test('a move shows at once, and quick moves are saved together', async () => {
  const { editor, log, shown, saved } = setup();
  await editor.load();
  const first = editor.move('c', -1);
  assert.equal(shown(), 'acb');
  void editor.move('c', -1);
  void editor.move('b', -1);
  assert.equal(shown(), 'cba');
  assert.equal(await first, true);
  assert.equal(saved(), 'cba');
  assert.deepEqual(log, ['read', 'order acb', 'order cba']);
});

test('the ends of the list stay put', async () => {
  const { editor, log, shown } = setup();
  await editor.load();
  await editor.move('a', -1);
  await editor.move('c', 1);
  assert.equal(shown(), 'abc');
  assert.deepEqual(log, ['read']);
});

test('hiding right after a move saves the order first', async () => {
  const { editor, log, shown } = setup();
  await editor.load();
  void editor.move('a', 1);
  assert.equal(await editor.setHidden('c', true), true);
  assert.deepEqual(log, ['read', 'order bac', 'hide c']);
  assert.equal(shown(), 'ba');
  assert.deepEqual(editor.state.questions?.hidden.map((f) => f.id), ['c']);
  assert.deepEqual(editor.state.notice, { ok: true, text: 'c changed.' });
  assert.equal(editor.state.busy, false);
});

test('one change at a time', async () => {
  const { editor, saved } = setup();
  await editor.load();
  const add = editor.add({ label: 'd', kind: 'score', unit: null });
  assert.equal(await editor.add({ label: 'd', kind: 'score', unit: null }), false);
  assert.equal(await editor.move('a', 1), false);
  assert.equal(await add, true);
  assert.equal(saved(), 'abcd');
});

test('a failed move goes back to the saved order and says why', async () => {
  const { editor, server, shown } = setup();
  await editor.load();
  server.fail = true;
  assert.equal(await editor.move('a', 1), false);
  assert.equal(shown(), 'abc');
  assert.deepEqual(editor.state.notice, { ok: false, text: 'Offline.' });
  // Nothing is stuck: the next change works.
  server.fail = false;
  assert.equal(await editor.move('a', 1), true);
  assert.equal(shown(), 'bac');
});

test('a move after the list changed on the website shows the new list', async () => {
  const { editor, server, shown } = setup();
  await editor.load();
  server.addElsewhere('d');
  assert.equal(await editor.move('a', 1), false);
  assert.equal(shown(), 'abcd');
});

test('a slow read never undoes a move made meanwhile', async () => {
  const { editor, shown } = setup();
  await editor.load();
  const slow = editor.load();
  const move = editor.move('a', 1);
  await Promise.all([slow, move]);
  assert.equal(shown(), 'bac');
});

test('renames a question, and keeps its name when that fails', async () => {
  const { editor, server, shown } = setup();
  await editor.load();
  assert.equal(await editor.edit('b', { label: 'x' }), true);
  assert.equal(shown(), 'axc');
  server.fail = true;
  assert.equal(await editor.edit('x', { label: 'y' }), false);
  assert.equal(shown(), 'axc');
  assert.deepEqual(editor.state.notice, { ok: false, text: 'Offline.' });
});

test('counts the answers before a question is deleted', async () => {
  const { editor, server } = setup();
  await editor.load();
  await editor.setHidden('c', true);
  assert.equal(await editor.countAnswers('c'), 3);
  assert.equal(editor.state.questions?.hidden.length, 1);
  assert.equal(await editor.remove('c'), true);
  assert.equal(editor.state.questions?.hidden.length, 0);
  server.fail = true;
  assert.equal(await editor.countAnswers('a'), null);
  assert.deepEqual(editor.state.notice, { ok: false, text: 'Offline.' });
});
