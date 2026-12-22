import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Spacing } from '@/constants/theme';

import { useHealth } from './health-provider';

const time = (at: number) => {
  const date = new Date(at);
  const sameDay = date.toDateString() === new Date().toDateString();
  return date.toLocaleString('en-US', {
    ...(!sameDay && { month: 'short', day: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  });
};

/** The offer on Today. It goes away once Apple Health is connected. */
export function ConnectHealthCard() {
  const { sync, state } = useHealth();
  if (!sync || state?.phase !== 'off') return null;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Connect Apple Health
      </AppText>
      <AppText tone="muted">
        Brings in your last 90 days of sleep, steps, active energy, heart readings and workouts, then
        keeps up each time you open the app. Baseline+ only reads. It never changes anything in Health.
      </AppText>
      <ErrorText error={state.error} />
      <View style={styles.action}>
        <Button
          label={state.busy ? 'Connecting…' : 'Connect Apple Health'}
          disabled={state.busy}
          onPress={() => void sync.connect()}
        />
      </View>
    </Card>
  );
}

/** Status and the way to stop, on More. */
export function HealthSettingsCard() {
  const { sync, state } = useHealth();
  if (!sync || !state || state.phase === 'idle') return null;
  if (state.phase === 'off') return <ConnectHealthCard />;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Apple Health
      </AppText>
      <AppText tone="muted">
        {state.busy
          ? 'Syncing…'
          : state.lastSyncedAt === null
            ? 'Connected. Nothing has synced yet.'
            : `Last synced ${time(state.lastSyncedAt)}.`}
      </AppText>
      {state.foundNothing && !state.busy ? (
        <AppText>
          Apple Health had nothing to share. To check what Baseline+ may read, open the Health app, tap
          your picture, then Apps, then Baseline+.
        </AppText>
      ) : null}
      <ErrorText error={state.error} />
      <View style={styles.buttons}>
        <Button
          variant="secondary"
          label="Sync now"
          disabled={state.busy}
          onPress={() => void sync.sync({ force: true })}
        />
        <Button
          variant="secondary"
          label="Stop syncing"
          accessibilityHint="Days already saved stay in Baseline+"
          disabled={state.busy}
          onPress={() => void sync.disconnect()}
        />
      </View>
    </Card>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <AppText tone="warn" accessibilityRole="alert">
      {error}
    </AppText>
  );
}

const styles = StyleSheet.create({
  action: {
    marginTop: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
