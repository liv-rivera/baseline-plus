import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  letterDrop,
  linePath,
  lineThickness,
  LOGO_MS,
  panelOpacity,
  panelRect,
  placeLogo,
  REVEAL_MS,
  ringShare,
  riseShare,
  uprightPath,
} from './timeline.ts';

const screen = { width: 390, height: 844 };
const logo = placeLogo(screen.width, screen.height);
const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);
const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.1, `${actual} is not ${expected}`);

test('starts as a plain green screen, like the native splash', () => {
  assert.equal(linePath(0, logo), '');
  assert.equal(uprightPath(0, logo), '');
  assert.ok(letterDrop(0, logo) > logo.letterHeight);
});

test('the line settles flat under the B', () => {
  const [, startY, , endY] = numbers(linePath(900, logo));
  close(startY, logo.baseline);
  close(endY, logo.baseline);
});

test('the finished line is the crossbar of the plus', () => {
  const [x0, y0, x1, y1] = numbers(linePath(LOGO_MS, logo));
  close(x0, logo.plusX - logo.plusArm);
  close(x1, logo.plusX + logo.plusArm);
  close(y0, logo.plusY);
  close(y1, logo.plusY);
  assert.equal(lineThickness(LOGO_MS, logo), logo.plusThickness);
  const [, top, bottom] = numbers(uprightPath(LOGO_MS, logo));
  close(bottom - top, logo.plusArm * 2);
  assert.equal(letterDrop(LOGO_MS, logo), 0);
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
    assert.ok(placed.plusX + placed.plusArm + placed.plusThickness / 2 < width);
    assert.ok(placed.baseline < height);
  }
});
