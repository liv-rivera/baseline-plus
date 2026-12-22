import { StyleSheet, Text, type TextProps } from 'react-native';

import { Colors, DisplayFont, Fonts } from '@/constants/theme';

export type AppTextProps = TextProps & {
  variant?: 'body' | 'display' | 'title' | 'heading' | 'label' | 'small' | 'eyebrow';
  tone?: 'ink' | 'muted' | 'accent' | 'brandInk' | 'warn' | 'highlight';
};

const toneColor = {
  ink: Colors.ink,
  muted: Colors.muted,
  accent: Colors.accent,
  brandInk: Colors.brandInk,
  warn: Colors.warn,
  highlight: Colors.highlight,
} as const;

/** Text in the app's type scale. Defaults to body copy in ink. */
export function AppText({ variant = 'body', tone = 'ink', style, ...rest }: AppTextProps) {
  return <Text style={[styles.base, styles[variant], { color: toneColor[tone] }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: {
    fontFamily: Fonts?.text,
  },
  body: {
    fontSize: 16,
    lineHeight: 23,
  },
  display: {
    fontFamily: DisplayFont,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: DisplayFont,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -0.4,
  },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  small: {
    fontSize: 13,
    lineHeight: 18,
  },
  eyebrow: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
