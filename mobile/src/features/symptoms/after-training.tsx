import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import type { Insights, ResponseCurve } from '@/lib/types';

import { signed } from './symptom-rows';
import { WebLink } from './web-link';

const DAY_NAMES = ['Training day', 'Next day', '2 days on', '3 days on'];
const WHEN = ['on the day', 'the next day', '2 days later', '3 days later'];

/** How each symptom moves on a bigger training day and the three days after it. */
export function AfterTraining({ insights, hasEffort }: { insights: Insights; hasEffort: boolean }) {
  const { afterTraining, needs, evidence } = insights;
  const { curves, middle, basis } = afterTraining;
  if (!curves.length)
    return (
      <AppText tone="muted">
        {middle === null
          ? 'This starts once your records include training sessions as well as check-ins.'
          : `This needs at least ${needs.biggerDays} bigger training days with check-ins on the days around them, plus some similar lighter days to compare with.`}
      </AppText>
    );
  const sessions =
    basis === 'effort' ? 'your harder sessions (minutes × effort)' : `more than ${Math.round(middle ?? 0)} minutes`;
  return (
    <>
      <View style={styles.key}>
        <KeyLine dashed={false} text={`After ${sessions}`} />
        <KeyLine dashed text="After lighter or rest days that started out similar" />
      </View>
      {curves.map((curve, index) => (
        <Curve key={curve.field} curve={curve} divided={index > 0} />
      ))}
      <AppText variant="small" tone="muted">
        Points above or below your average for the 3 days before. It shows what tended to follow, not what caused it, and
        it isn’t a guide to how much to do.
      </AppText>
      {evidence.afterTraining[0] ? (
        <WebLink path={evidence.afterTraining[0].link} label="The research behind this" />
      ) : null}
      {basis === 'minutes' && !hasEffort ? (
        <>
          <AppText variant="small" tone="muted">
            Minutes don’t show how hard a session was.
          </AppText>
          <WebLink path="/home/settings/check-in#check-in-fields" label="Add Session effort to your check-in" />
        </>
      ) : null}
    </>
  );
}

function KeyLine({ dashed, text }: { dashed: boolean; text: string }) {
  return (
    <View style={styles.keyLine}>
      <Svg width={22} height={4}>
        <Line
          x1={0}
          x2={22}
          y1={2}
          y2={2}
          stroke={dashed ? Colors.muted : Colors.ink}
          strokeWidth={dashed ? 2 : 3}
          strokeDasharray={dashed ? '4 4' : undefined}
        />
      </Svg>
      <AppText variant="small" tone="muted" style={styles.keyText}>
        {text}
      </AppText>
    </View>
  );
}

const W = 320;
const H = 132;
const PAD = { left: 34, right: 12, top: 10, bottom: 22 };

function Curve({ curve, divided }: { curve: ResponseCurve; divided: boolean }) {
  const { field, bigger, lighter, days, rise } = curve;
  const most = Math.max(1, ...[...bigger, ...lighter].map((v) => Math.ceil(Math.abs(v) * 2) / 2));
  const x = (i: number) => PAD.left + (i / (bigger.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + ((most - v) / (2 * most)) * (H - PAD.top - PAD.bottom);
  const line = (values: number[]) => values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <View style={[styles.curve, divided && styles.divider]}>
      <AppText variant="label" accessibilityRole="header">
        {field}
      </AppText>
      <AppText>
        {rise
          ? `${rise.points.toFixed(1)} ${field === 'Energy' ? 'lower' : 'higher'} than after similar lighter days, clearest ${WHEN[rise.day]}.`
          : 'No clear change for the worse after bigger days.'}{' '}
        <AppText variant="small" tone="muted">
          {days} days
        </AppText>
      </AppText>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${field}. ${bigger.map((v, i) => `${DAY_NAMES[i]} ${signed(v)}, against ${signed(lighter[i])} after lighter days`).join('. ')}.`}
        style={styles.plot}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {[most, 0, -most].map((tick) => (
            <G key={tick}>
              <Line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? Colors.lineStrong : Colors.line}
              />
              <SvgText x={PAD.left - 6} y={y(tick) + 4} textAnchor="end" {...axis}>
                {signed(tick)}
              </SvgText>
            </G>
          ))}
          <Polyline points={line(lighter)} fill="none" stroke={Colors.muted} strokeWidth={2} strokeDasharray="4 4" />
          <Polyline points={line(bigger)} fill="none" stroke={Colors.ink} strokeWidth={2} strokeLinejoin="round" />
          {bigger.map((v, i) => (
            <G key={i}>
              <Circle cx={x(i)} cy={y(v)} r={4} fill={Colors.ink} stroke={Colors.surface} strokeWidth={2} />
              <SvgText
                x={x(i)}
                y={H - 5}
                textAnchor={i === 0 ? 'start' : i === bigger.length - 1 ? 'end' : 'middle'}
                {...axis}>
                {['Day', '+1', '+2', '+3'][i]}
              </SvgText>
            </G>
          ))}
        </Svg>
      </View>
    </View>
  );
}

const axis = { fill: Colors.muted, fontSize: 12, fontFamily: Fonts?.text } as const;

const styles = StyleSheet.create({
  key: {
    gap: Spacing.one,
  },
  keyLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  keyText: {
    flex: 1,
  },
  curve: {
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
    paddingTop: Spacing.three,
  },
  plot: {
    width: '100%',
    maxWidth: 420,
    aspectRatio: W / H,
    marginTop: Spacing.one,
  },
});
