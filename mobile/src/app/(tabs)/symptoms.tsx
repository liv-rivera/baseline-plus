import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { RefreshControl } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Colors } from '@/constants/theme';
import { AfterTraining } from '@/features/symptoms/after-training';
import { Flares } from '@/features/symptoms/flares';
import { LinesUp } from '@/features/symptoms/lines-up';
import { SameEffort } from '@/features/symptoms/same-effort';
import { Sessions } from '@/features/symptoms/sessions';
import { SymptomDays } from '@/features/symptoms/symptom-days';
import type { Insights, Records } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

/** The website's Symptoms page: day by day, flares, after training, by session, and what lines up. */
export default function SymptomsScreen() {
  const records = useCached<Records>('/api/metrics');
  const insights = useCached<Insights>('/api/insights');
  const [refreshing, setRefreshing] = useState(false);
  const error = records.error ?? insights.error;
  const load = () => Promise.all([records.load(), insights.load()]);
  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen
      title="Symptoms"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.accent} />}>
      {records.data && insights.data ? (
        <>
          {error ? (
            <AppText tone="warn" accessibilityRole="alert">
              {error}
            </AppText>
          ) : null}
          <Sections records={records.data} insights={insights.data} />
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}

function Sections({ records: { checkIns, vitals }, insights }: { records: Records; insights: Insights }) {
  const router = useRouter();
  const end = checkIns.reduce((newest, c) => (c.date > newest ? c.date : newest), '');
  if (!end)
    return (
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          No check-ins yet
        </AppText>
        <AppText tone="muted">Answer a question in your check-in and it shows up here.</AppText>
        <Button label="Check in" onPress={() => router.navigate('/check-in')} />
      </Card>
    );
  const hasEffort = checkIns.some((c) => c.checkIn.symptoms?.some((s) => s.label === 'Session effort'));
  return (
    <>
      <Section title="Day by day">
        <SymptomDays checkIns={checkIns} vitals={vitals} end={end} />
      </Section>
      {insights.flares ? (
        <Section title="Flares">
          <Flares result={insights.flares} insights={insights} />
        </Section>
      ) : null}
      {insights.sameEffort ? (
        <Section title="Same pace, in a flare">
          <SameEffort result={insights.sameEffort} insights={insights} />
        </Section>
      ) : null}
      <Section title="After training">
        <AfterTraining insights={insights} hasEffort={hasEffort} />
      </Section>
      <Section title="Sessions and what followed">
        <Sessions insights={insights} />
      </Section>
      <Section title="What lines up">
        <LinesUp insights={insights} />
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </Card>
  );
}
