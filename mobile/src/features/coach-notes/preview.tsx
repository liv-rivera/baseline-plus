import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';

import type { Page } from './page';

/** The page as it will be shared. */
export function Preview({ page }: { page: Page }) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {page.title}
      </AppText>
      <AppText variant="small" tone="muted">
        {page.about.join(' · ')}
      </AppText>
      {page.sections.map(({ title, lines, note }) => (
        <View key={title} style={styles.section}>
          <AppText variant="label" accessibilityRole="header">
            {title}
          </AppText>
          {lines.map((line, index) => (
            <AppText key={index}>{line}</AppText>
          ))}
          {note ? (
            <AppText variant="small" tone="muted">
              {note}
            </AppText>
          ) : null}
        </View>
      ))}
      <AppText variant="small" tone="muted" style={styles.section}>
        {page.footer}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.two,
  },
});
