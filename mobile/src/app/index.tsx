import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { webUrl } from '@/lib/config';

function todayLabel(date = new Date()) {
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function TodayScreen() {
  return (
    <Screen title="Today" subtitle={todayLabel()}>
      <Card tone="brand">
        <AppText variant="eyebrow" tone="brandInk" style={styles.dim}>
          Readiness
        </AppText>
        <AppText variant="heading" tone="brandInk">
          Your readiness will show here
        </AppText>
        <AppText tone="brandInk" style={styles.dim}>
          Once the app can sign in, today&apos;s score, sleep, HRV and resting heart rate land on this
          screen.
        </AppText>
        <View style={styles.action}>
          <Button
            variant="onBrand"
            label="Open the full dashboard"
            onPress={() => openWebPage(webUrl('/home'))}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Today&apos;s check-in</AppText>
        <AppText tone="muted">
          Energy, symptoms and notes for today. You can fill it in on the Check-in tab once it&apos;s
          ready, or on the web for now.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dim: {
    opacity: 0.8,
  },
  action: {
    marginTop: Spacing.two,
  },
});
