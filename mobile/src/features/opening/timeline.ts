/**
 * The maths behind the opening animation, kept apart from the views so it can be tested.
 * Every function says 'worklet' because Reanimated calls it on the UI thread.
 *
 * It has two clocks. The logo clock draws the logo. The reveal clock starts once the app is
 * ready and takes the green away. Both count in milliseconds.
 */

/** The logo is finished at this point, and can wait here for as long as the app needs. */
export const LOGO_MS = 1500;
export const REVEAL_MS = 800;

/** The logo's shapes, in the 1024-point square of assets/images/icon.png. */
export const LETTER_PATH =
  'M239 303H406C494 303 547 343 547 411C547 458 520 490 472 502C527 509 562 548 562 604C562 676 507 720 417 720H239ZM323 371V476H401C438 476 461 456 461 423C461 390 438 371 401 371ZM323 541V652H405C449 652 474 633 474 597C474 561 449 541 405 541Z';
const LOGO_CENTRE = { x: 528, y: 511 };
const LETTER_FOOT = 720;
const LETTER_HEIGHT = 417;
const PLUS = { x: 714.5, y: 405.5, arm: 76, thickness: 53 };

const LINE_THICKNESS = 4;
const LINE_POINTS = 78;

export type Rect = { left: number; top: number; width: number; height: number; radius: number };
export type Logo = ReturnType<typeof placeLogo>;

/** Where the logo sits on a screen: centred across, a little above the middle. */
export function placeLogo(width: number, height: number) {
  const scale = (Math.min(width, 480) / 390) * 0.34;
  const x = width / 2;
  const y = height * 0.474;
  return {
    width,
    x,
    y,
    scale,
    left: x - LOGO_CENTRE.x * scale,
    top: y - LOGO_CENTRE.y * scale,
    letterHeight: LETTER_HEIGHT * scale,
    /** The flat line's height, just under the B. */
    baseline: y + (LETTER_FOOT - LOGO_CENTRE.y) * scale + LINE_THICKNESS / 2,
    plusX: x + (PLUS.x - LOGO_CENTRE.x) * scale,
    plusY: y + (PLUS.y - LOGO_CENTRE.y) * scale,
    plusArm: PLUS.arm * scale,
    plusThickness: PLUS.thickness * scale,
  };
}

/** How far `time` is from `start` to `end`, from 0 to 1. */
export function progress(time: number, start: number, end: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (time - start) / (end - start)));
}

export function mix(from: number, to: number, share: number): number {
  'worklet';
  return from + (to - from) * share;
}

export function easeOut(share: number): number {
  'worklet';
  return 1 - (1 - share) ** 3;
}

export function easeInOut(share: number): number {
  'worklet';
  return share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2;
}

/** Goes slightly past the end and comes back. */
function easeOutBack(share: number): number {
  'worklet';
  return 1 + 2.7 * (share - 1) ** 3 + 1.7 * (share - 1) ** 2;
}

/** The line: runs across unevenly, settles flat, then gathers into the plus's crossbar. */
export function linePath(time: number, logo: Logo): string {
  'worklet';
  const head = mix(-10, logo.width + 10, easeInOut(progress(time, 80, 560)));
  if (head <= -10) return '';
  const settle = progress(time, 480, 860);
  const swing = (1 - easeOut(settle)) * Math.cos(settle * 7);
  const gather = easeInOut(progress(time, 960, 1220));
  const lift = easeOutBack(progress(time, 1130, 1380));
  const from = mix(-10, logo.plusX - logo.plusArm, gather);
  const to = Math.min(head, mix(logo.width + 10, logo.plusX + logo.plusArm, gather));
  const height = mix(logo.baseline, logo.plusY, lift);
  // Once it's flat, two points are enough.
  const points = settle === 1 ? 1 : LINE_POINTS;
  let path = '';
  for (let i = 0; i <= points; i++) {
    const x = mix(from, to, i / points);
    const across = (x / logo.width) * 390;
    const bump =
      Math.sin(across / 21) * 26 + Math.sin(across / 9.5 + 1) * 13 + Math.sin(across / 47 + 2) * 24;
    const y = height + swing * bump * Math.sin(progress(x, 0, logo.width) * Math.PI);
    path += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return path;
}

export function lineThickness(time: number, logo: Logo): number {
  'worklet';
  return mix(LINE_THICKNESS, logo.plusThickness, progress(time, 1130, 1380));
}

/** The plus's upright, which grows out from the crossbar. */
export function uprightPath(time: number, logo: Logo): string {
  'worklet';
  if (time <= 1290) return '';
  const arm = logo.plusArm * easeOutBack(progress(time, 1290, 1480));
  return `M${logo.plusX} ${logo.plusY - arm}V${logo.plusY + arm}`;
}

/** How far the B still is below its place. It rises from behind the line. */
export function letterDrop(time: number, logo: Logo): number {
  'worklet';
  return (logo.letterHeight + 12) * (1 - easeOut(progress(time, 680, 1060)));
}

/** The green panel: from the whole screen to `card`, or up off the top when there's no card. */
export function panelRect(
  time: number,
  screen: { width: number; height: number },
  card: Rect | null
): Rect {
  'worklet';
  const share = easeInOut(progress(time, 0, 480));
  if (!card)
    return {
      left: 0,
      top: 0,
      width: screen.width,
      height: screen.height * (1 - share),
      radius: 60 * Math.sin(share * Math.PI),
    };
  return {
    left: card.left * share,
    top: card.top * share,
    width: mix(screen.width, card.width, share),
    height: mix(screen.height, card.height, share),
    radius: card.radius * share,
  };
}

/** After the panel lands on the card, it fades and the card's own words show. */
export function panelOpacity(time: number): number {
  'worklet';
  return 1 - progress(time, 480, 640);
}

/** The cards below fade in and move up into place. */
export function riseShare(time: number): number {
  'worklet';
  return easeOut(progress(time, 200, 600));
}

/** The score ring fills once its card is there. */
export function ringShare(time: number): number {
  'worklet';
  return easeInOut(progress(time, 400, REVEAL_MS));
}
