import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { CardBorder, CardShadow, Colors, Radius, Spacing } from '@/constants/theme';

type Props = ViewProps & {
  tone?: 'surface' | 'brand' | 'soft';
  children: ReactNode;
};

/** A rounded panel: white by default, forest green for the hero, soft green for hints. */
export function Card({ tone = 'surface', style, children, ...rest }: Props) {
  return (
    <View style={[styles.card, styles[tone], style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three + Spacing.one,
    gap: Spacing.two,
  },
  surface: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: CardBorder,
    boxShadow: CardShadow,
  },
  brand: {
    backgroundColor: Colors.brand,
  },
  soft: {
    backgroundColor: Colors.accentSoft,
  },
});
