/**
 * Design tokens, copied from the web app's src/app/globals.css so the
 * phone and the site look like one product (T296 visual refresh).
 * The web app is light only, so the phone app is too for now.
 */
import { Platform } from 'react-native';

export const Colors = {
  bg: '#fafaf9',
  surface: '#ffffff',
  surfaceMuted: '#f1f2f0',
  ink: '#1c211e',
  muted: '#5c605d',
  line: '#e4e5e2',
  lineStrong: '#cbcdc9',

  brand: '#143a2e',
  brandInk: '#f3eee4',
  /** The B and the plus, as in the app icon. */
  logo: { letter: '#eaf5f0', plus: '#70d49f' },

  /** Main actions: near-black pills. */
  action: '#1c211e',
  actionPressed: '#343a36',
  actionInk: '#ffffff',

  /** Selection and "good". */
  accent: '#1f6b4c',
  accentPressed: '#17573d',
  accentSoft: '#e2eee5',
  good: '#1f7a4f',
  warn: '#b3261e',
  warnSoft: '#f7e3dc',
  steady: '#9a6110',

  /** Terracotta, used sparingly: eyebrow labels, today's marker, focus. */
  highlight: '#b9471f',
  highlightSoft: '#f6e2d6',
  focus: '#b9471f',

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
  small: 12,
  card: 16,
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

/** Instrument Serif, the site's headline face. Loaded in the root layout. */
export const DisplayFont = 'InstrumentSerif_400Regular';

export const MaxContentWidth = 640;
