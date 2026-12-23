import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { CardBorder, CardShadow, Colors, MetricColors, Radius, Spacing } from '@/constants/theme';
import type { TodaySummary } from '@/lib/types';

import { METRIC_KEYS, METRICS, type MetricKey } from './metrics';

const ICONS: Record<MetricKey, SymbolViewProps['name']> = {
  steps: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  move: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  rest: { ios: 'moon.fill', android: 'bedtime', web: 'bedtime' },
  breathwork: { ios: 'wind', android: 'air', web: 'air' },
};

/** Today's totals. Each card opens the page with its history. */
export function MetricCards({ metrics }: { metrics: TodaySummary['metrics'] }) {
  return (
    <View style={styles.grid}>
      {METRIC_KEYS.map((key) => (
        <MetricCard key={key} metric={key} value={metrics?.[METRICS[key].total] ?? null} />
      ))}
    </View>
  );
}

function MetricCard({ metric, value }: { metric: MetricKey; value: number | null }) {
  const router = useRouter();
  const { label, format } = METRICS[metric];
  const { main, soft } = MetricColors[metric];
  const shown = value === null ? 'Nothing yet' : format(value);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${shown}`}
      accessibilityHint="Opens the details"
      onPress={() => router.push({ pathname: '/details/[metric]', params: { metric } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.tint}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={`tint-${metric}`} x1="0" y1="0" x2="0.35" y2="1">
              <Stop offset="0" stopColor={soft} />
              <Stop offset="0.62" stopColor={Colors.surface} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#tint-${metric})`} />
        </Svg>
      </View>
      <View style={styles.line}>
        <View style={[styles.icon, { backgroundColor: main }]}>
          <SymbolView name={ICONS[metric]} size={17} tintColor="#ffffff" />
        </View>
        <AppText variant="label" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.name}>
          {label}
        </AppText>
      </View>
      <AppText variant="heading" tone={value === null ? 'muted' : 'ink'} style={value === null ? null : styles.value}>
        {shown}
      </AppText>
      <AppText variant="small" style={[styles.more, { color: main }]}>
        Details ›
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three - Spacing.one,
  },
  card: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: CardBorder,
    backgroundColor: Colors.surface,
    boxShadow: CardShadow,
  },
  pressed: {
    opacity: 0.7,
  },
  tint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: Radius.card - 1,
    overflow: 'hidden',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  icon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  name: {
    flexShrink: 1,
  },
  value: {
    fontSize: 22,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  more: {
    fontWeight: '600',
  },
});
