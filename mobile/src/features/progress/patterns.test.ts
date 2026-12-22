import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Patterns } from '../../lib/types.ts';
import { compareWithSeen, patternKeys, patternsText } from './patterns.ts';

const note = { kind: 'count', text: '' };
const patterns = (changes: Partial<Patterns> = {}): Patterns => ({
  status: 'collecting',
  days: 19,
  needsDays: 28,
  windowDays: 90,
  dateCounts: true,
  readingDays: 10,
  needsReadingDays: 12,
  found: [],
  evidenceLink: '/research',
  ...changes,
});

test('counts down with the server’s own number of days', () => {
  assert.equal(patternsText({ note, patterns: patterns() }).title, '9 more check-ins until we can look for patterns');
  assert.equal(patternsText({ note, patterns: patterns({ days: 27 }) }).title, '1 more check-in until we can look for patterns');
  assert.match(patternsText({ note, patterns: patterns({ needsDays: 40 }) }).title, /^21 more/);
  assert.equal(patternsText({ note, patterns: patterns() }).hint, null);
});

test('says why a check-in without a score didn’t move the count', () => {
  assert.match(patternsText({ note, patterns: patterns({ dateCounts: false }) }).hint ?? '', /1 to 5 question/);
  assert.equal(patternsText({ note: null, patterns: patterns({ dateCounts: false }) }).hint, null);
});

test('is upfront about needing sleep or heart readings', () => {
  assert.match(patternsText({ note, patterns: patterns({ readingDays: 0 }) }).hint ?? '', /Apple Health, Garmin or Oura/);
  assert.match(patternsText({ note, patterns: patterns({ status: 'ready', days: 30, readingDays: 3 }) }).detail, /You have 3 so far/);
  assert.equal(patternsText({ note, patterns: patterns({ status: 'ready', days: 30, readingDays: 30 }) }).title, 'No clear patterns yet');
});

test('a pattern is new once, even when its numbers move or it goes away for a while', () => {
  const keys = patternKeys([{ factor: 'sleep', field: 'Energy', text: 'After shorter nights…' }]);
  const first = compareWithSeen(keys, []);
  assert.deepEqual(first, { fresh: ['sleep:Energy'], remember: ['sleep:Energy'] });
  assert.deepEqual(compareWithSeen([], first.remember).remember, ['sleep:Energy']);
  assert.deepEqual(compareWithSeen(['hrv:Dizziness', 'sleep:Energy'], first.remember).fresh, ['hrv:Dizziness']);
});
