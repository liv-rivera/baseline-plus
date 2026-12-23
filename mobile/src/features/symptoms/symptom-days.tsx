import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Colors, Spacing } from '@/constants/theme';
import { addDays, monthDay } from '@/lib/dates';
import type { Records } from '@/lib/types';

import { symptomRows } from './symptom-rows';

const DAYS = 42;

/** One row per symptom, one square per day. */
export function SymptomDays({ checkIns, vitals, end }: Pick<Records, 'checkIns' | 'vitals'> & { end: string }) {
  const rows = symptomRows(checkIns, end, DAYS);
  const alertsOn = new Map(vitals.map((v) => [v.date, v.highHeartRateAlerts ?? 0]));
  const alerts = Array.from({ length: DAYS }, (_, i) => alertsOn.get(addDays(end, i - DAYS + 1)) ?? 0);
  const totalAlerts = alerts.reduce((sum, n) => sum + n, 0);
  const alertDays = alerts.filter(Boolean).length;
  if (!rows.length)
    return <AppText tone="muted">No 1 to 5 answers in the last 6 weeks. They show up here after a check-in.</AppText>;
  return (
    <View style={styles.rows}>
      {rows.map(({ field, values, week, previousWeek }) => (
        <Strip
          key={field}
          field={field}
          colors={values.map((value) => (value === null ? null : Colors.scores[value - 1]))}
          accessibilityLabel={`${field}: ${values.filter((v) => v !== null).length} answers in ${DAYS} days${week === null ? '' : `, averaging ${week.toFixed(1)} over the last 7 days${previousWeek === null ? '' : `, and ${previousWeek.toFixed(1)} the week before`}`}`}>
          {week === null ? (
            '–'
          ) : (
            <>
              <AppText variant="small" style={styles.strong}>
                {week.toFixed(1)}
              </AppText>{' '}
              this week{previousWeek === null ? '' : `, was ${previousWeek.toFixed(1)}`}
            </>
          )}
        </Strip>
      ))}
      {totalAlerts ? (
        <Strip
          field="High heart rate alerts"
          colors={alerts.map((n) => (n ? Colors.warn : null))}
          accessibilityLabel={`High heart rate alerts from your watch: ${totalAlerts} on ${alertDays} of ${DAYS} days`}>
          <AppText variant="small" style={styles.strong}>
            {totalAlerts}
          </AppText>{' '}
          on {alertDays} {alertDays === 1 ? 'day' : 'days'}
        </Strip>
      ) : null}
      <View style={styles.line}>
        <AppText variant="small" tone="muted">
          {monthDay(addDays(end, 1 - DAYS))}
        </AppText>
        <AppText variant="small" tone="muted">
          {monthDay(end)}
        </AppText>
      </View>
      <View style={styles.key}>
        <View style={styles.swatches} aria-hidden>
          {Colors.scores.map((color) => (
            <View key={color} style={[styles.swatch, { backgroundColor: color }]} />
          ))}
        </View>
        <AppText variant="small" tone="muted" style={styles.keyText}>
          1 is lightest, 5 is darkest. Gaps are days without an answer.
        </AppText>
      </View>
    </View>
  );
}

function Strip({
  field,
  colors,
  accessibilityLabel,
  children,
}: {
  field: string;
  colors: (string | null)[];
  accessibilityLabel: string;
  children: ReactNode;
}) {
  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={styles.strip}>
      <View style={styles.line}>
        <AppText variant="label" style={styles.field}>
          {field}
        </AppText>
        <AppText variant="small" tone="muted" style={styles.average}>
          {children}
        </AppText>
      </View>
      <View style={styles.cells}>
        {colors.map((color, i) => (
          <View key={i} style={[styles.cell, color ? { backgroundColor: color } : null]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  strip: {
    gap: 6,
  },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: Spacing.two,
  },
  field: {
    flexShrink: 1,
  },
  average: {
    fontVariant: ['tabular-nums'],
  },
  strong: {
    fontWeight: '600',
  },
  cells: {
    flexDirection: 'row',
    gap: 1.5,
  },
  cell: {
    flex: 1,
    height: 24,
    borderRadius: 2.5,
    backgroundColor: Colors.surfaceMuted,
  },
  key: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  keyText: {
    flex: 1,
  },
  swatches: {
    flexDirection: 'row',
    gap: 2,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
});
