import { useRouter } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { LinkList } from '@/components/link-list';
import { Loading } from '@/components/loading';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { NoticeText } from '@/features/settings/notice-text';
import { useChange } from '@/features/settings/use-change';
import { api } from '@/lib/api';
import type { CheckInSettings } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

const PATH = '/api/check-ins/settings';

const TIMES = [
  { value: 'evening', label: 'Evening' },
  { value: 'morning', label: 'Morning' },
] as const;
const ABOUT = {
  evening: 'You check in about the day you just had.',
  morning: 'You check in about last night and today.',
};
const UNITS = [
  { value: 'L', label: 'Litres (L)' },
  { value: 'oz', label: 'US fl oz' },
] as const;

type Setting = Pick<CheckInSettings, 'checkInTime'> | Pick<CheckInSettings, 'fluidUnit'>;

export default function CheckInSettingsScreen() {
  const router = useRouter();
  const { data, error, load, set } = useCached<CheckInSettings>(PATH);
  const time = useChange();
  const unit = useChange();
  const busy = time.busy || unit.busy;

  if (!data)
    return (
      <Screen title="Daily check-in" underBar>
        <Loading error={error} onRetry={load} />
      </Screen>
    );

  /** Shows the choice straight away, and goes back when it can't be saved. */
  const save = async ({ run }: ReturnType<typeof useChange>, setting: Setting) => {
    if (busy) return;
    set({ ...data, ...setting });
    const saved = await run(async () => (await api<{ message: string }>(PATH, { method: 'PUT', body: setting })).message);
    if (!saved) set(data);
    // The new unit is on the questions too.
    void load();
  };

  return (
    <Screen title="Daily check-in" underBar>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          When do you usually check in?
        </AppText>
        <Segmented
          label="When you check in"
          options={TIMES}
          value={data.checkInTime}
          onChange={(checkInTime) => checkInTime !== data.checkInTime && void save(time, { checkInTime })}
        />
        <AppText tone="muted">{ABOUT[data.checkInTime]}</AppText>
        {time.notice?.ok ? null : <NoticeText notice={time.notice} />}
      </Card>
      <Card>
        <AppText variant="heading" accessibilityRole="header">
          Measure fluids in
        </AppText>
        <Segmented
          label="Fluid unit"
          options={UNITS}
          value={data.fluidUnit}
          onChange={(fluidUnit) => fluidUnit !== data.fluidUnit && void save(unit, { fluidUnit })}
        />
        <AppText tone="muted">Amounts you&apos;ve already saved are converted, so your history stays the same.</AppText>
        <NoticeText notice={unit.notice} />
      </Card>
      <LinkList
        rows={[
          {
            label: 'Check-in questions',
            detail: 'Add, rename, hide or reorder them',
            onPress: () => router.push('/check-in-questions'),
          },
        ]}
      />
    </Screen>
  );
}
