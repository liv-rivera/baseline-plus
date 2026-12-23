import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Colors, Spacing } from '@/constants/theme';
import { shortDay } from '@/lib/dates';
import { formatMetric } from '@/lib/format';
import type { Metric } from '@/lib/types';

import { TRENDS, type Reading } from './trends';

/** Days listed before "Show more days". */
const PAGE = 14;

/** Every number in the charts, newest day first. */
export function TrendDays({ all, window }: { all: Record<Metric, Reading[]>; window: { from: string; to: string } }) {
  const [shown, setShown] = useState(PAGE);
  const byDay = new Map<string, Partial<Record<Metric, number>>>();
  for (const { metric } of TRENDS)
    for (const { date, value } of all[metric])
      if (date >= window.from && date <= window.to) byDay.set(date, { ...byDay.get(date), [metric]: value });
  const days = [...byDay].sort(([a], [b]) => b.localeCompare(a));
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Day by day
      </AppText>
      {days.slice(0, shown).map(([date, values], index) => (
        <View key={date} accessible style={[styles.day, index > 0 && styles.divider]}>
          <AppText variant="label">{shortDay(date)}</AppText>
          <View style={styles.values}>
            {TRENDS.map(({ metric, name }) => {
              const value = values[metric];
              return value === undefined ? null : (
                <AppText key={metric} variant="small" tone="muted">
                  {name}{' '}
                  <AppText variant="small" style={styles.number}>
                    {formatMetric(metric, value)}
                  </AppText>
                </AppText>
              );
            })}
          </View>
        </View>
      ))}
      {days.length > shown ? (
        <Button variant="secondary" label="Show more days" onPress={() => setShown(shown + PAGE)} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  day: {
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three - Spacing.one,
  },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
  },
  number: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
