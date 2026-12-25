/**
 * The maths behind the opening animation, kept apart from the views so it can be tested.
 * Every function says 'worklet' because Reanimated calls it on the UI thread. A worklet takes
 * the ones it calls with it when it's defined, so those have to come first in this file.
 *
 * It has two clocks. The logo clock draws the logo. The reveal clock starts once the app is
 * ready and takes the green away. Both count in milliseconds.
 */

/** The logo is finished at this point, and can wait here for as long as the app needs. */
export const LOGO_MS = 1500;
export const REVEAL_MS = 800;

/** The logo's shapes, in the 1024-point square of assets/images/icon.png. */
const LOGO_CENTRE = { x: 525, y: 508 };
/** One line: down the stem, round the bowl, then out along the baseline. */
const LETTER = { stemTop: 230, bowlX: 453, bowlY: 616, radius: 170, tailEnd: 767, thickness: 72 };
/** The plus sits in the middle of the bowl. */
const PLUS = { arm: 54, thickness: 48 };

const LINE_THICKNESS = 4;
const LINE_POINTS = 78;

export type Rect = { left: number; top: number; width: number; height: number; radius: number };
export type Logo = ReturnType<typeof placeLogo>;

/** Where the logo sits on a screen: centred across, a little above the middle. */
export function placeLogo(width: number, height: number) {
  const scale = (Math.min(width, 480) / 390) * 0.27;
  const x = width / 2;
  const y = height * 0.474;
  const bowlX = x + (LETTER.bowlX - LOGO_CENTRE.x) * scale;
  const bowlY = y + (LETTER.bowlY - LOGO_CENTRE.y) * scale;
  const radius = LETTER.radius * scale;
  const thickness = LETTER.thickness * scale;
  return {
    width,
    x,
    y,
    bowlX,
    bowlY,
    radius,
    thickness,
    stemTop: y + (LETTER.stemTop - LOGO_CENTRE.y) * scale,
    tailEnd: x + (LETTER.tailEnd - LOGO_CENTRE.x) * scale,
    /** The flat line's height, which is also the bottom of the bowl. */
    baseline: bowlY + radius,
    bottom: bowlY + radius + thickness / 2,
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

/** Runs across unevenly, then settles flat. */
function flatPath(time: number, logo: Logo): string {
  'worklet';
  const head = mix(-10, logo.width + 10, easeInOut(progress(time, 80, 560)));
  if (head <= -10) return '';
  const settle = progress(time, 480, 860);
  const swing = (1 - easeOut(settle)) * Math.cos(settle * 7);
  let path = '';
  for (let i = 0; i <= LINE_POINTS; i++) {
    const x = mix(-10, head, i / LINE_POINTS);
    const across = (x / logo.width) * 390;
    const bump =
      Math.sin(across / 21) * 26 + Math.sin(across / 9.5 + 1) * 13 + Math.sin(across / 47 + 2) * 24;
    const y = logo.baseline + swing * bump * Math.sin(progress(x, 0, logo.width) * Math.PI);
    path += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return path;
}

/**
 * Both ends of the flat line slide in towards the bottom of the bowl. The left half carries on
 * round the bowl. The right half goes the other way, up the stem, and leaves its end behind as
 * the baseline.
 */
function curlPath(share: number, logo: Logo): string {
  'worklet';
  const { bowlX, bowlY, radius, baseline } = logo;
  const quarter = (Math.PI / 2) * radius;

  const turn = 1.5 * Math.PI * share;
  const round =
    `M${mix(-10, bowlX, share)} ${baseline}L${bowlX} ${baseline}` +
    `A${radius} ${radius} 0 ${turn > Math.PI ? 1 : 0} 0 ` +
    `${bowlX + radius * Math.sin(turn)} ${bowlY + radius * Math.cos(turn)}`;

  const climbed = (quarter + bowlY - logo.stemTop) * share;
  const bend = Math.min(climbed, quarter) / radius;
  const up =
    `M${mix(logo.width + 10, logo.tailEnd, share)} ${baseline}L${bowlX} ${baseline}` +
    `A${radius} ${radius} 0 0 1 ` +
    `${bowlX - radius * Math.sin(bend)} ${bowlY + radius * Math.cos(bend)}` +
    (climbed > quarter ? `L${bowlX - radius} ${bowlY - (climbed - quarter)}` : '');
  return round + up;
}

/** The line: runs across unevenly, settles flat, then curls up into the b. */
export function linePath(time: number, logo: Logo): string {
  'worklet';
  const curl = easeInOut(progress(time, 880, 1340));
  return curl > 0 ? curlPath(curl, logo) : flatPath(time, logo);
}

export function lineThickness(time: number, logo: Logo): number {
  'worklet';
  return mix(LINE_THICKNESS, logo.thickness, easeInOut(progress(time, 960, 1360)));
}

/** The plus, which grows out from the middle of the bowl. */
export function plusPath(time: number, logo: Logo): string {
  'worklet';
  if (time <= 1240) return '';
  const arm = logo.plusArm * easeOutBack(progress(time, 1240, 1480));
  const { bowlX: x, bowlY: y } = logo;
  return `M${x - arm} ${y}L${x + arm} ${y}M${x} ${y - arm}L${x} ${y + arm}`;
}

/** Keeps the plus from popping in at full thickness. */
export function plusThickness(time: number, logo: Logo): number {
  'worklet';
  return logo.plusThickness * easeOut(progress(time, 1240, 1400));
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
