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

  /** 1 to 5 answers: one hue, light to dark. */
  scores: ['#cfe6da', '#96c9b0', '#55a681', '#1b7a52', '#0b3f2b'],
} as const;

/** One colour per metric, the same as --metric-* on the web. */
export const MetricColors = {
  steps: { main: '#2f6fdb', soft: '#e4edfd' },
  move: { main: '#d9481f', soft: '#fde6dd' },
  rest: { main: '#6b4fc4', soft: '#ece6fa' },
  breathwork: { main: '#0f8a9b', soft: '#dcf2f4' },
} as const;

/** Lines on Trends. Sleep shares its colour with Rest, where the same minutes are counted. */
export const TrendColors = {
  hrv: '#2563a8',
  resting_heart_rate: '#c2386b',
  sleep_duration: MetricColors.rest.main,
} as const;

/** White cards lift off the page the way they do on the web (--shadow-card, --card-border). */
export const CardShadow = '0 1px 2px rgba(20, 24, 22, 0.05), 0 8px 24px rgba(20, 24, 22, 0.07)';
export const CardBorder = 'rgba(20, 24, 22, 0.06)';

export const Radius = {
  small: 12,
  card: 20,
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
