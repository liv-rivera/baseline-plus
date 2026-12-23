import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

type Props = {
  title: string;
  subtitle?: string;
  /** A pull-to-refresh control. */
  refreshControl?: ScrollViewProps['refreshControl'];
  /** Stays in view above the scrolling content, for problems that need attention. */
  banner?: ReactNode;
  /** The screen sits under a navigation bar, which already clears the top of the phone. */
  underBar?: boolean;
  children: ReactNode;
};

/** A page: safe-area padding, a large title and scrolling content. */
export function Screen({ title, subtitle, refreshControl, banner, underBar, children }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={underBar ? ['left', 'right'] : ['top', 'left', 'right']}>
      {banner}
      <ScrollView
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic">
        <View style={styles.column}>
          <View style={styles.header}>
            {subtitle ? (
              <AppText variant="eyebrow" tone="highlight">
                {subtitle}
              </AppText>
            ) : null}
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.three + Spacing.one,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six + Spacing.five,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
});
