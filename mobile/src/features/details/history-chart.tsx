import { useId, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { Colors, Fonts } from '@/constants/theme';
import { monthDay } from '@/lib/dates';

import { fittedTicks, minuteTick, numberTick, runs, scaleTicks, smoothPath } from './chart';

const HEIGHT = 210;
const PAD = { left: 38, right: 10, top: 12, bottom: 26 };
const DAY_MS = 86_400_000;

type Props = {
  days: { date: string; total: number }[];
  from: string;
  to: string;
  color: string;
  inMinutes: boolean;
  /** The day being read. */
  selected: string;
  onSelect: (date: string) => void;
  accessibilityLabel: string;
  /** The usual range on each day, drawn as a band behind the line. */
  usual?: { date: string; low: number; high: number }[];
  /** Step sizes for a scale that fits the readings. Without them it starts at 0. */
  fitSteps?: readonly number[];
};

/** One number a day as a line. Touch or drag across it to read a day. */
export function HistoryChart({
  days,
  from,
  to,
  color,
  inMinutes,
  selected,
  onSelect,
  accessibilityLabel,
  usual = [],
  fitSteps,
}: Props) {
  const fill = `fill${useId().replace(/\W/g, '')}`;
  const [width, setWidth] = useState(0);
  const index = (date: string) => Math.round((Date.parse(date) - Date.parse(from)) / DAY_MS);
  const last = index(to);
  const totals = days.map((d) => d.total);
  const ticks = fitSteps
    ? fittedTicks([...totals, ...usual.flatMap((d) => [d.low, d.high])], fitSteps)
    : scaleTicks(Math.max(0, ...totals), inMinutes);
  const bottom = ticks[0];
  const top = ticks[ticks.length - 1];
  const plot = width - PAD.left - PAD.right;
  const base = HEIGHT - PAD.bottom;
  const x = (i: number) => PAD.left + (i / last) * plot;
  const y = (value: number) => base - ((value - bottom) / (top - bottom)) * (base - PAD.top);

  const points = days.map((day) => ({ index: index(day.date), date: day.date, x: x(index(day.date)), y: y(day.total) }));
  const read = points.find((p) => p.date === selected);
  const readX = x(index(selected));
  const bands = runs(usual.map((day) => ({ ...day, index: index(day.date) }))).filter((run) => run.length > 1);
  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    const nearest = points.reduce((a, b) =>
      Math.abs(b.x - nativeEvent.locationX) < Math.abs(a.x - nativeEvent.locationX) ? b : a
    );
    if (nearest.date !== selected) onSelect(nearest.date);
  };
  // Dots only where they have room. A day with gaps on both sides always needs one.
  const roomy = plot / last >= 7;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={pick}
      onResponderMove={pick}
      style={styles.chart}>
      {width ? (
        <View style={styles.drawing}>
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0.02} />
              </LinearGradient>
            </Defs>
            {bands.map((run) => {
              const upper = smoothPath(run.map((d) => ({ x: x(d.index), y: y(d.high) })));
              const lower = smoothPath(run.map((d) => ({ x: x(d.index), y: y(d.low) })).reverse());
              return <Path key={run[0].date} d={`${upper} L${lower.slice(1)} Z`} fill={color} fillOpacity={0.14} />;
            })}
            {ticks.map((tick) => (
              <Line key={tick} x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={Colors.line} />
            ))}
            {ticks.map((tick) => (
              <SvgText key={tick} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" {...label}>
                {inMinutes ? minuteTick(tick) : numberTick(tick)}
              </SvgText>
            ))}
            {[0, Math.round(last / 2), last].map((i) => (
              <SvgText
                key={i}
                x={x(i)}
                y={HEIGHT - 6}
                textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
                {...label}>
                {monthDay(new Date(Date.parse(from) + i * DAY_MS).toISOString().slice(0, 10))}
              </SvgText>
            ))}
            <Line x1={readX} x2={readX} y1={PAD.top} y2={base} stroke={Colors.muted} strokeDasharray="4 4" />
            {runs(points).map((run) => {
              const line = smoothPath(run);
              // The fill means "this much from 0", so a fitted scale goes without.
              return run.length > 1 && !fitSteps ? (
                <Path key={run[0].date} d={`${line} L${run[run.length - 1].x},${base} L${run[0].x},${base} Z`} fill={`url(#${fill})`} />
              ) : null;
            })}
            {runs(points).map((run) => (
              <Path key={run[0].date} d={smoothPath(run)} stroke={color} strokeWidth={2.5} strokeLinejoin="round" fill="none" />
            ))}
            {runs(points)
              .filter((run) => roomy || run.length === 1)
              .flat()
              .map((p) => (
                <Circle key={p.date} cx={p.x} cy={p.y} r={3.5} fill={color} stroke={Colors.surface} strokeWidth={1.5} />
              ))}
            {read ? <Circle cx={read.x} cy={read.y} r={6} fill={color} stroke={Colors.surface} strokeWidth={2} /> : null}
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

const label = { fill: Colors.muted, fontSize: 11, fontFamily: Fonts?.text } as const;

const styles = StyleSheet.create({
  chart: {
    height: HEIGHT,
  },
  // Touches belong to the chart, so their position is measured from its left edge.
  drawing: {
    pointerEvents: 'none',
  },
});
