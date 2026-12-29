import { useRouter } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { TextLink } from '@/components/text-link';
import { Colors, Spacing } from '@/constants/theme';
import { exportRecords } from '@/features/settings/export-records';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import { webUrl } from '@/lib/config';
import { useCached } from '@/lib/use-cached';

const USAGE = '/api/usage/choice';

/** Keep the wording in step with the website's Data & privacy settings. */
export default function DataScreen() {
  const router = useRouter();
  const usage = useCached<{ on: boolean }>(USAGE);
  const choice = useChange();
  const download = useChange();

  const count = async (on: boolean) => {
    const before = usage.data;
    if (!before || choice.busy) return;
    usage.set({ on });
    const saved = await choice.run(
      async () => (await api<{ message: string }>(USAGE, { method: 'PUT', body: { on } })).message
    );
    if (!saved) usage.set(before);
  };

  return (
    <Screen title="Data & privacy" underBar>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Your data
        </AppText>
        <AppText>
          Baseline+ keeps your account details, your daily totals and activities, the heart rate and HRV readings you
          bring in, your check-ins with the questions you set up, your weekly plan, your event plans, and your notes for a coach or doctor if
          you write any. Only you can see them, unless you share those notes or a download yourself.
        </AppText>
        <TextLink
          role="link"
          label="Read the data and privacy guide"
          onPress={() => openWebPage(webUrl('/privacy-guide'))}
        />
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Download my records
        </AppText>
        <AppText tone="muted">
          One JSON file with every saved day, activity, reading, check-in, planned workout and event plan. It holds your health data, so keep it
          somewhere private.
        </AppText>
        <Button
          variant="secondary"
          label={download.busy ? 'Getting your records…' : 'Download my records'}
          disabled={download.busy}
          onPress={() =>
            void download.run(async () => {
              await exportRecords();
              return null;
            })
          }
        />
        <NoticeText notice={download.notice} />
      </Card>
      {usage.data ? (
        <Card>
          <View style={styles.row}>
            <AppText variant="heading" style={styles.label}>
              Usage counts
            </AppText>
            <Switch
              accessibilityLabel="Usage counts"
              value={usage.data.on}
              disabled={choice.busy}
              onValueChange={(on) => void count(on)}
              trackColor={{ true: Colors.accent }}
            />
          </View>
          <AppText tone="muted">
            To learn whether Baseline+ is useful, we count the days you open its main pages, save a check-in, add data
            or use this app. We never count what you enter: no symptoms, scores, notes, conditions or health readings.
            No outside analytics company gets them. Turning this off deletes the counts we have for you.
          </AppText>
          <NoticeText notice={choice.notice} />
        </Card>
      ) : (
        <Loading error={usage.error} onRetry={usage.load} />
      )}
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Delete all data
        </AppText>
        <AppText tone="muted">
          Clears your records and check-ins and keeps your account. Useful for starting over.
        </AppText>
        <TextLink tone="warn" label="Delete all data" onPress={() => router.push('/settings/delete-data')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    flex: 1,
  },
});
