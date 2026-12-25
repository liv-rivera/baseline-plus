import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  linePath,
  lineThickness,
  LOGO_MS,
  panelOpacity,
  panelRect,
  placeLogo,
  plusPath,
  plusThickness,
  REVEAL_MS,
  ringShare,
  riseShare,
} from './timeline.ts';

const screen = { width: 390, height: 844 };
const logo = placeLogo(screen.width, screen.height);
const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);
const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.1, `${actual} is not ${expected}`);

test('starts as a plain green screen, like the native splash', () => {
  assert.equal(linePath(0, logo), '');
  assert.equal(plusPath(0, logo), '');
});

test('the line settles flat across the whole screen', () => {
  const points = numbers(linePath(870, logo));
  points.filter((_, i) => i % 2).forEach((y) => close(y, logo.baseline));
  close(points[0], -10);
  close(points[points.length - 2], screen.width + 10);
});

test('the curl starts from the same flat line', () => {
  const [round, up] = linePath(880.001, logo).split('M').slice(1).map(numbers);
  close(round[0], -10);
  close(up[0], screen.width + 10);
  close(round[1], logo.baseline);
  close(up[1], logo.baseline);
});

test('the finished line is the b in the app icon', () => {
  const icon = readFileSync(new URL('../../../../scripts/brand/logo.svg', import.meta.url), 'utf8');
  const [letter, plus] = [...icon.matchAll(/ d="([^"]+)"/g)].map((match) => numbers(match[1]));
  const [stemX, stemTop, bowlY, radius, , , , , bowlX] = letter;
  const [baseline, tailEnd] = letter.slice(-2);
  const scale = logo.radius / radius;
  const x = (value: number) => logo.bowlX + (value - bowlX) * scale;
  const y = (value: number) => logo.bowlY + (value - bowlY) * scale;

  const [round, up] = linePath(LOGO_MS, logo).split('M').slice(1).map(numbers);
  // Round the bowl, ending where the stem meets it.
  close(round[round.length - 2], x(stemX));
  close(round[round.length - 1], y(bowlY));
  // From the end of the baseline to the top of the stem.
  close(up[0], x(tailEnd));
  close(up[1], y(baseline));
  close(up[up.length - 2], x(stemX));
  close(up[up.length - 1], y(stemTop));
  assert.equal(lineThickness(LOGO_MS, logo), logo.thickness);

  const [left, middle, right] = plus;
  const drawn = numbers(plusPath(LOGO_MS, logo));
  close(drawn[0], x(left));
  close(drawn[1], y(middle));
  close(drawn[2], x(right));
  assert.equal(plusThickness(LOGO_MS, logo), logo.plusThickness);
});

test('the green covers the screen, then lands exactly on the card', () => {
  const card = { left: 20, top: 146, width: 350, height: 144, radius: 16 };
  assert.deepEqual(panelRect(0, screen, card), { left: 0, top: 0, ...screen, radius: 0 });
  assert.deepEqual(panelRect(480, screen, card), card);
  assert.equal(panelOpacity(480), 1);
  assert.equal(panelOpacity(REVEAL_MS), 0);
});

test('with no card, the green leaves the screen', () => {
  assert.equal(panelRect(0, screen, null).height, screen.height);
  assert.equal(panelRect(480, screen, null).height, 0);
});

test('nothing on the page is left hidden or half drawn', () => {
  assert.equal(riseShare(REVEAL_MS), 1);
  assert.equal(ringShare(REVEAL_MS), 1);
});

test('the logo stays on screen on small and large phones', () => {
  for (const [width, height] of [[320, 568], [440, 956], [844, 390]]) {
    const placed = placeLogo(width, height);
    assert.ok(placed.tailEnd + placed.thickness / 2 < width);
    assert.ok(placed.bottom < height);
  }
});
