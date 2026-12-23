import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import type { Plan } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

export default function PlanScreen() {
  const { data, error, load } = useCached<Plan>('/api/plan');
  return (
    <Screen title="Plan" underBar>
      {data ? (
        <>
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              {data.plan.name}: {data.plan.price}
            </AppText>
            <AppText>{data.plan.summary}</AppText>
            {data.plan.includes.map((item) => (
              <AppText key={item} tone="muted">
                • {item}
              </AppText>
            ))}
          </Card>
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              Payments
            </AppText>
            <AppText>There&apos;s no card on file and nothing renews.</AppText>
            <AppText tone="muted">
              You won&apos;t be charged automatically after the beta. If paid plans arrive, you&apos;ll hear about it
              ahead of time and choose whether to sign up.
            </AppText>
          </Card>
        </>
      ) : (
        <Loading error={error} onRetry={load} />
      )}
    </Screen>
  );
}
