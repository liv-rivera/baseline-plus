import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'onBrand' | 'danger';
  accessibilityHint?: string;
  disabled?: boolean;
};

/** The web app's .button / .button-secondary, sized for thumbs (48pt). */
export function Button({ label, onPress, variant = 'primary', accessibilityHint, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && pressedStyles[variant],
        disabled && styles.disabled,
      ]}>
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
  danger: '#ffffff',
} as const;

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  primary: {
    backgroundColor: Colors.action,
  },
  secondary: {
    backgroundColor: Colors.surface,
    borderColor: Colors.lineStrong,
  },
  onBrand: {
    backgroundColor: Colors.brandInk,
  },
  danger: {
    backgroundColor: Colors.warn,
  },
  disabled: {
    opacity: 0.6,
  },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: Colors.actionPressed },
  secondary: { backgroundColor: Colors.surfaceMuted },
  onBrand: { opacity: 0.85 },
  danger: { opacity: 0.85 },
});
