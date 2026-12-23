import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { CardShadow, Colors, Radius, Spacing } from '@/constants/theme';

type Props<T> = {
  /** Read out before the options, such as "Range". */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of choices where one is always picked. */
export function Segmented<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected && styles.selected]}>
            <AppText
              variant="small"
              tone={selected ? 'ink' : 'muted'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
              style={styles.label}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
  },
  option: {
    flexGrow: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
  },
  selected: {
    backgroundColor: Colors.surface,
    boxShadow: CardShadow,
  },
  label: {
    fontWeight: '600',
  },
});
