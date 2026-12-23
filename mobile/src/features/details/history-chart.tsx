import { useId, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { Colors, Fonts } from '@/constants/theme';
import { monthDay } from '@/lib/dates';

import { minuteTick, numberTick, runs, scaleTicks, smoothPath } from './chart';
import type { DetailDay } from './metrics';

const HEIGHT = 210;
const PAD = { left: 38, right: 10, top: 12, bottom: 26 };
const DAY_MS = 86_400_000;

type Props = {
  days: DetailDay[];
  from: string;
  to: string;
  color: string;
  inMinutes: boolean;
  /** The day being read. */
  selected: string;
  onSelect: (date: string) => void;
  accessibilityLabel: string;
};

/** Daily totals as a line. Touch or drag across it to read a day. */
export function HistoryChart({ days, from, to, color, inMinutes, selected, onSelect, accessibilityLabel }: Props) {
  const fill = `fill${useId().replace(/\W/g, '')}`;
  const [width, setWidth] = useState(0);
  const index = (date: string) => Math.round((Date.parse(date) - Date.parse(from)) / DAY_MS);
  const last = index(to);
  const ticks = scaleTicks(Math.max(0, ...days.map((d) => d.total)), inMinutes);
  const top = ticks[ticks.length - 1];
  const plot = width - PAD.left - PAD.right;
  const base = HEIGHT - PAD.bottom;
  const x = (i: number) => PAD.left + (i / last) * plot;
  const y = (value: number) => base - (value / top) * (base - PAD.top);

  const points = days.map((day) => ({ index: index(day.date), date: day.date, x: x(index(day.date)), y: y(day.total) }));
  const read = points.find((p) => p.date === selected);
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
            {read ? (
              <Line x1={read.x} x2={read.x} y1={PAD.top} y2={base} stroke={Colors.muted} strokeDasharray="4 4" />
            ) : null}
            {runs(points).map((run) => {
              const line = smoothPath(run);
              return run.length > 1 ? (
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
