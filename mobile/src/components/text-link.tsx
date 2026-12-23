import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';

type Props = {
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'warn';
  /** Set to 'link' when it opens a web page. */
  role?: 'button' | 'link';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A quiet action that's only words. */
export function TextLink({ label, onPress, tone = 'accent', role = 'button', disabled, style }: Props) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={12}
      onPress={onPress}
      style={style}>
      <AppText variant="label" tone={tone}>
        {label}
      </AppText>
    </Pressable>
  );
}
