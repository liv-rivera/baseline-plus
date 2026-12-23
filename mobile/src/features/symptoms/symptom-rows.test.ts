import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays } from '../../lib/dates.ts';
import type { DayAnswers } from '../../lib/types.ts';
import { signed, symptomRows } from './symptom-rows.ts';

const END = '2026-12-22';
const checkIn = (back: number, energy: number | null, symptoms: DayAnswers['checkIn']['symptoms'] = []): DayAnswers => ({
  date: addDays(END, -back),
  checkIn: { energy, soreness: null, symptoms },
});

test('one row per 1 to 5 question, oldest day first, with gaps kept', () => {
  const rows = symptomRows(
    [
      checkIn(0, 4, [
        { label: 'Dizziness', kind: 'score', value: 2 },
        { label: 'Flare today', kind: 'yes_no', value: true },
        { label: 'Salt', kind: 'faces', value: 3 },
      ]),
      checkIn(2, 3),
    ],
    END,
    4
  );
  assert.deepEqual(rows.map((r) => [r.field, r.values]), [
    ['Energy', [null, 3, null, 4]],
    ['Dizziness', [null, null, null, 2]],
  ]);
});

test('averages a week only with 3 answers or more', () => {
  const [row] = symptomRows([checkIn(0, 4), checkIn(3, 3), checkIn(6, 2), checkIn(7, 5), checkIn(9, 5)], END, 42);
  assert.equal(row.week, 3);
  assert.equal(row.previousWeek, null);
});

test('shows direction with a sign', () => {
  assert.deepEqual([1.24, -0.4, 0.04].map(signed), ['+1.2', '−0.4', '0']);
});
