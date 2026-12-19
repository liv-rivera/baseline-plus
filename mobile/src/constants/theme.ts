/**
 * "Clear and calm" design tokens, copied from the web app's
 * src/app/globals.css so the phone and the site look like one product.
 * The web app is light only, so the phone app is too for now.
 */
import { Platform } from 'react-native';

export const Colors = {
  bg: '#f6f8f7',
  surface: '#ffffff',
  surfaceMuted: '#f0f4f2',
  ink: '#10201a',
  muted: '#5b6b64',
  line: '#e1e7e4',
  lineStrong: '#c9d4cf',

  brand: '#0f3d2e',
  brandInk: '#eaf6ef',
  accent: '#0f7a4f',
  accentPressed: '#0b6241',
  accentSoft: '#e3f2ea',
  good: '#0f7a4f',
  warn: '#b4442a',
  warnSoft: '#f6e4dd',
  focus: '#d57b58',

  sport: {
    run: '#e4572e',
    ride: '#2f6fdb',
    swim: '#13a3b5',
    yoga: '#8a5cc7',
    strength: '#c48a12',
    other: '#9aa8a2',
  },
} as const;

export const Radius = {
  small: 8,
  card: 12,
  pill: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** System fonts: SF Pro on iPhone, Roboto on Android. */
export const Fonts = Platform.select({
  ios: { text: 'System', rounded: 'ui-rounded', mono: 'ui-monospace' },
  web: {
    text: 'system-ui, -apple-system, sans-serif',
    rounded: 'ui-rounded, system-ui, sans-serif',
    mono: 'ui-monospace, monospace',
  },
  default: { text: 'sans-serif', rounded: 'sans-serif', mono: 'monospace' },
});

export const MaxContentWidth = 640;
