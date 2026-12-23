// Goes through the app on a running Android emulator the way a person would, with the demo
// account, and saves a picture of each screen. Used by .github/workflows/android.yml.
//
//   BASELINE_DEMO_PASSWORD=... node scripts/try-android.mjs path/to/app.apk [folder for pictures]
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [apk, folder = 'android-screens'] = process.argv.slice(2);
const password = process.env.BASELINE_DEMO_PASSWORD;
assert.ok(apk && password, 'Give the APK, and set BASELINE_DEMO_PASSWORD.');
const APP = 'app.baselineplus.mobile';
mkdirSync(folder, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { maxBuffer: 64 * 1024 * 1024 });
const shell = (...args) => adb('shell', ...args).toString();
const picture = (name) => writeFileSync(path.join(folder, `${name}.png`), adb('exec-out', 'screencap', '-p'));

/** What's on the screen now: each element's text and the middle of its box. */
function elements() {
  // The dump fails while something is still moving, and the caller tries again.
  shell('uiautomator', 'dump', '/sdcard/ui.xml');
  return [...shell('cat', '/sdcard/ui.xml').matchAll(/<node [^>]*>/g)].flatMap(([node]) => {
    const value = (name) => node.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '';
    const [left, top, right, bottom] = (value('bounds').match(/\d+/g) ?? []).map(Number);
    const text = value('text') || value('content-desc');
    return text && bottom > top ? [{ text, x: (left + right) / 2, y: (top + bottom) / 2 }] : [];
  });
}

async function find(wanted, { seconds = 45, last = false } = {}) {
  const until = Date.now() + seconds * 1000;
  let seen = [];
  while (Date.now() < until) {
    try {
      seen = elements();
      const matches = seen.filter(({ text }) => (typeof wanted === 'string' ? text === wanted : wanted.test(text)));
      if (matches.length) return last ? matches[matches.length - 1] : matches[0];
    } catch {}
    await sleep(1000);
  }
  picture('stuck');
  throw new Error(`Couldn't find ${wanted}. On the screen: ${seen.map(({ text }) => text).join(' | ')}`);
}

const tapAt = ({ x, y }) => shell('input', 'tap', String(Math.round(x)), String(Math.round(y)));
const tap = async (wanted, options) => tapAt(await find(wanted, options));
const swipeUp = () => shell('input', 'swipe', '500', '1700', '500', '600', '400');

async function scrollTo(wanted) {
  for (let i = 0; i < 20; i++) {
    try {
      return await find(wanted, { seconds: 2 });
    } catch {
      swipeUp();
      await sleep(800);
    }
  }
  throw new Error(`Couldn't scroll to ${wanted}.`);
}

try {
  adb('install', '-r', apk);
  shell('logcat', '-c');
  shell('monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1');

  await find('Log in');
  await sleep(2000);
  picture('1-log-in');
  await tap('Email', { last: true });
  shell('input', 'text', 'demo@baseline.example');
  await tap('Password', { last: true });
  shell('input', 'text', password);
  await sleep(1500);
  picture('2-log-in-keyboard');
  // With the keyboard still open, as someone on a phone would.
  await tap('Log in', { last: true });

  await find('Your check-in');
  await sleep(3000);
  picture('3-today');
  tapAt(await scrollTo(/^Steps, /));
  await find(/^Your middle day/);
  picture('4-steps');
  await tap('Rest');
  await find(/^Rest and sleep each day/);
  picture('5-rest');
  // Android's own back button.
  shell('input', 'keyevent', 'KEYCODE_BACK');
  await find('Today');

  await tap('Symptoms', { last: true });
  await find('Day by day');
  picture('6-symptoms');

  await tap('Check-in', { last: true });
  await find(/^Answers save as you tap/);
  picture('7-check-in');
  await tap(/^3/);
  await find('Saved');
  picture('8-check-in-saved');

  await tap('More', { last: true });
  await find('Sleep, steps and heart readings');
  picture('9-more');
  console.log('Went through every screen.');
} finally {
  const crashes = shell('logcat', '-d', 'AndroidRuntime:E', 'ReactNativeJS:W', '*:S');
  if (/\S/.test(crashes.replace(/^-+ .*$/gm, ''))) console.log(`From the phone's log:\n${crashes.slice(-6000)}`);
}
