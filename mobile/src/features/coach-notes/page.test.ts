import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CoachNotes, CoachNotesView } from '../../lib/types.ts';
import { pageHtml, pageOf } from './page.ts';

const notes: CoachNotes = { on: true, affects: 'Dizzy when I stand.\n\nWorse in heat.', limits: '', helps: 'Salt', include: [] };
const flare = { start: '2026-12-02', end: '2026-12-06', days: 5, ongoing: false, marked: true, fields: ['Dizziness'] };
const view: Omit<CoachNotesView, 'notes'> = {
  conditions: ['POTS', 'Migraine'],
  flares: [flare],
  asOf: '2026-12-24',
  maxLength: 400,
};
const page = (change: Partial<CoachNotes> = {}, records = view) => pageOf({ ...notes, ...change }, records, 'Sam', '2026-12-25');

test('only what was written is on the page until something is added', () => {
  assert.deepEqual(page().sections, [
    { title: 'How it affects me', lines: ['Dizzy when I stand.', 'Worse in heat.'] },
    { title: 'What helps', lines: ['Salt'] },
  ]);
  const html = pageHtml(page());
  for (const hidden of ['Sam', 'POTS', 'Dizziness', 'Dec 2 to']) assert.ok(!html.includes(hidden));
});

test('adds the name, conditions and flares when asked', () => {
  const full = page({ include: ['name', 'conditions', 'flares'] });
  assert.deepEqual(full.about, ['Sam', 'Dec 25, 2026']);
  assert.deepEqual(full.sections.map(({ title }) => title), [
    'My conditions', 'How it affects me', 'What helps', 'Flares in the last 6 months',
  ]);
  assert.equal(full.sections[3].lines[0], 'Dec 2 to Dec 6, 2026 (5 days, marked by me). Changed most: Dizziness.');
});

test('says when a flare is still going, was found from scores, or crosses a year', () => {
  const [ongoing, past] = page({ include: ['flares'] }, {
    ...view,
    flares: [
      { ...flare, ongoing: true, marked: false, fields: [] },
      { ...flare, start: '2025-12-30', end: '2026-01-02' },
    ],
  }).sections[2].lines;
  assert.equal(ongoing, 'Since Dec 2, 2026, still going at my last check-in (5 days, found from my daily scores).');
  assert.match(past, /^Dec 30, 2025 to Jan 2, 2026/);
});

test('says how many flares are left off', () => {
  const { lines, note } = page({ include: ['flares'] }, { ...view, flares: Array(6).fill(flare) }).sections[2];
  assert.equal(lines.length, 4);
  assert.match(note ?? '', /^The newest 4 of 6\./);
});

test('leaves out sections with nothing in them', () => {
  const none = { ...view, conditions: [], flares: [] };
  assert.equal(page({ affects: '', helps: ' ', include: ['conditions', 'flares'] }, none).sections.length, 0);
});

test('typed text can never become markup', () => {
  const html = pageHtml(page({ helps: '<img src=x onerror="alert(1)"> & more' }));
  assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; more'));
  assert.ok(!html.includes('<img'));
});
