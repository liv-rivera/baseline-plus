import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Props = {
  /** The question, read out before the choices. */
  name: string;
  options: { label: string; detail: string }[];
  /** Which one is picked, counted from 0. */
  picked: number;
  onPick: (index: number) => void;
};

/** One choice from a few, each with a line about it. */
export function OptionList({ name, options, picked, onPick }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name}>
      {options.map(({ label, detail }, index) => {
        const selected = index === picked;
        return (
          <Pressable
            key={label}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${label}. ${detail}`}
            onPress={() => onPick(index)}
            style={({ pressed }) => [styles.option, index > 0 && styles.divider, pressed && styles.pressed]}>
            <View style={[styles.ring, selected && styles.selected]} />
            <View style={styles.text}>
              <AppText variant="label">{label}</AppText>
              <AppText variant="small" tone="muted">
                {detail}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  pressed: {
    opacity: 0.6,
  },
  ring: {
    width: 22,
    height: 22,
    borderRadius: Radius.pill,
    borderWidth: 2,
    borderColor: Colors.muted,
  },
  selected: {
    borderWidth: 7,
    borderColor: Colors.accent,
  },
  text: {
    flex: 1,
  },
});
