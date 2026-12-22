import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';

/** What a screen shows while its first load is running, or when that load failed. */
export function Loading({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error)
    return (
      <View style={styles.wait}>
        <ActivityIndicator color={Colors.accent} accessibilityLabel="Loading" />
      </View>
    );
  return (
    <Card>
      <AppText accessibilityRole="alert">{error}</AppText>
      <Button variant="secondary" label="Try again" onPress={onRetry} />
    </Card>
  );
}

const styles = StyleSheet.create({
  wait: {
    paddingVertical: Spacing.six,
  },
});
