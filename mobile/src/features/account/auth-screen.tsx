import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { OpeningRise } from '@/features/opening/opening';

type Props = {
  /** With a title, the screen sits under a bar with a back button. Without one it fills the phone. */
  title?: string;
  intro?: string;
  children: ReactNode;
};

/** The screens before you're logged in: one column that stays clear of the keyboard. */
export function AuthScreen({ title, intro, children }: Props) {
  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={title ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={title ? 96 : 0}>
        <ScrollView
          contentContainerStyle={[styles.scroll, !title && styles.centred]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
          <OpeningRise style={styles.column}>
            {title ? (
              <View style={styles.header}>
                <AppText variant="title" accessibilityRole="header">
                  {title}
                </AppText>
                {intro ? <AppText tone="muted">{intro}</AppText> : null}
              </View>
            ) : null}
            {children}
          </OpeningRise>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  fill: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  centred: {
    justifyContent: 'center',
  },
  column: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
});
