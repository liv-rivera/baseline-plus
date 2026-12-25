import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brokenRules } from '../../../../src/lib/research/wording.ts';
import { ACTIVITIES, findSwaps, GET_HELP, LENGTHS, TROUBLES, type Trouble } from './swaps.ts';

const ids = TROUBLES.map(({ id }) => id);
/** Every way to pick at least one thing. */
const combinations: Trouble[][] = Array.from({ length: 2 ** ids.length - 1 }, (_, i) =>
  ids.filter((_id, bit) => (i + 1) & (1 << bit))
);

function* everyAnswer() {
  for (const { id: activity } of ACTIVITIES)
    for (const planned of LENGTHS)
      for (const picked of combinations) {
        const found = findSwaps(activity, planned, picked);
        assert.ok(found);
        yield { activity, planned, picked, found, name: `${activity} ${planned} ${picked.join('+')}` };
      }
}

test('nothing picked means nothing to swap', () => {
  assert.equal(findSwaps('run', 30, []), null);
});

test('a swap is never longer than the plan', () => {
  for (const { planned, found, name } of everyAnswer())
    for (const { minutes } of found.swaps) assert.ok(minutes >= 5 && minutes <= planned, name);
});

test('picking one more thing never makes a swap longer', () => {
  for (const { activity, planned, picked, found, name } of everyAnswer())
    for (const extra of ids.filter((id) => !picked.includes(id))) {
      const stricter = findSwaps(activity, planned, [...picked, extra]);
      if (stricter?.swaps.length) assert.ok(stricter.swaps[0].minutes <= found.swaps[0].minutes, `${name} + ${extra}`);
    }
});

test('rest is always offered, and it is all there is after a crash', () => {
  for (const { picked, found, name } of everyAnswer()) {
    assert.ok(found.rest.title && found.rest.text, name);
    if (picked.includes('crash')) assert.deepEqual(found.swaps, [], name);
    else assert.ok(found.swaps.length >= 1 && found.swaps.length <= 3, name);
  }
});

test('nothing risky for the thing that was picked', () => {
  for (const { picked, found, name } of everyAnswer())
    for (const { posture, place, impact, strain } of found.swaps) {
      if (picked.includes('dizzy')) assert.ok(posture === 'seated' || posture === 'lying', name);
      if (picked.includes('dizzy') || picked.includes('breath')) assert.equal(place, 'indoors', name);
      if (picked.includes('head')) assert.notEqual(place, 'pool', name);
      if (picked.includes('heat')) assert.notEqual(place, 'outdoors', name);
      if (['joints', 'breath', 'head', 'stomach'].some((id) => picked.includes(id as Trouble)))
        assert.ok(!impact && !strain, name);
    }
});

test('the closest swap to the plan comes first', () => {
  assert.equal(findSwaps('run', 45, ['tired'])?.swaps[0].id, 'easyRun');
  assert.equal(findSwaps('run', 45, ['heat'])?.swaps[0].id, 'indoorRun');
  assert.equal(findSwaps('ride', 60, ['dizzy'])?.swaps[0].id, 'indoorBike');
  assert.equal(findSwaps('swim', 30, ['joints'])?.swaps[0].id, 'easySwim');
  assert.equal(findSwaps('run', 45, ['tired'])?.swaps[0].minutes, 20);
  assert.equal(findSwaps('run', 45, ['tired', 'joints'])?.swaps[0].minutes, 20);
  assert.equal(findSwaps('run', 45, ['tired', 'head'])?.swaps[0].minutes, 15);
  assert.equal(findSwaps('ride', 60, ['dizzy'])?.swaps[0].minutes, 30);
});

test('heat, joint pain and stomach trouble keep the planned length, alone or two at once', () => {
  const full: Trouble[] = ['joints', 'heat', 'stomach'];
  for (const { picked, found, name } of everyAnswer())
    if (picked.length < 3 && picked.every((id) => full.includes(id))) assert.ok(found.sameLength, name);
});

test('a reason to do less always shortens it', () => {
  for (const { planned, picked, found, name } of everyAnswer()) {
    if (['tired', 'breath', 'head'].some((id) => picked.includes(id as Trouble)) || picked.length > 2)
      for (const { minutes } of found.swaps) assert.ok(minutes <= planned / 2, name);
    if (picked.includes('dizzy')) for (const { minutes } of found.swaps) assert.ok(minutes <= 30, name);
  }
});

test('someone who crashes after effort never gets more than half, or more than anyone else', () => {
  for (const { activity, planned, picked, found, name } of everyAnswer())
    findSwaps(activity, planned, picked, true)?.swaps.forEach(({ minutes }, i) =>
      assert.ok(minutes <= planned / 2 && minutes <= found.swaps[i].minutes, name)
    );
});

test('the wording keeps to the safety rules', () => {
  const texts = new Set([GET_HELP]);
  for (const { found } of everyAnswer()) {
    texts.add(found.rest.title).add(found.rest.text);
    for (const { title, how } of found.swaps) texts.add(title).add(how);
    for (const { label, why } of found.why) texts.add(label).add(why);
  }
  for (const text of texts) assert.deepEqual(brokenRules(text), [], text);
});
