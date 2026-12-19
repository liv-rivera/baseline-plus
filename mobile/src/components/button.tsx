import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'onBrand';
  accessibilityHint?: string;
};

/** The web app's .button / .button-secondary, sized for thumbs (44pt). */
export function Button({ label, onPress, variant = 'primary', accessibilityHint }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[variant], pressed && pressedStyles[variant]]}>
      <AppText variant="label" style={{ color: textColor[variant] }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const textColor = {
  primary: '#ffffff',
  secondary: Colors.ink,
  onBrand: Colors.brand,
} as const;

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.small,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  primary: {
    backgroundColor: Colors.accent,
  },
  secondary: {
    backgroundColor: Colors.surface,
    borderColor: Colors.lineStrong,
  },
  onBrand: {
    backgroundColor: Colors.brandInk,
  },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: Colors.accentPressed },
  secondary: { backgroundColor: Colors.surfaceMuted },
  onBrand: { opacity: 0.85 },
});
