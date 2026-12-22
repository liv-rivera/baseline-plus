import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Colors } from '@/constants/theme';

const SIZE = 92;
const STROKE = 7;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** The readiness score out of 100, on the green card. */
export function ScoreRing({ score }: { score: number }) {
  const share = Math.max(0, Math.min(100, score)) / 100;
  return (
    <View
      style={styles.ring}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Readiness ${score} out of 100`}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={Colors.brandInk}
          strokeOpacity={0.18}
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={Colors.brandInk}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={[LENGTH * share, LENGTH]}
          fill="none"
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <AppText variant="title" tone="brandInk" maxFontSizeMultiplier={1.2}>
        {score}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
