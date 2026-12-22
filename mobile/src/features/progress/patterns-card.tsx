import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { openWebPage } from '@/components/external-link';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { webUrl } from '@/lib/config';
import type { CheckInProgress, Patterns } from '@/lib/types';

import { patternKeys, patternsText } from './patterns';
import { useNewPatterns } from './seen-patterns';

/** How close the first pattern is, then the patterns themselves. */
export function PatternsCard({ progress }: { progress: CheckInProgress }) {
  const { patterns } = progress;
  if (patterns.found.length) return <Found patterns={patterns} />;
  const { title, detail, hint } = patternsText(progress);
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {patterns.status === 'collecting' ? <Bar days={patterns.days} of={patterns.needsDays} /> : null}
      <AppText variant="small" tone="muted">
        {detail}
      </AppText>
      {hint ? <AppText variant="small">{hint}</AppText> : null}
    </Card>
  );
}

function Bar({ days, of }: { days: number; of: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Check-ins towards looking for patterns"
      accessibilityValue={{ min: 0, max: of, now: days }}
      style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(100, (days / of) * 100)}%` }]} />
    </View>
  );
}

function Found({ patterns: { found, windowDays, evidenceLink } }: { patterns: Patterns }) {
  const [open, setOpen] = useState(false);
  const { fresh, first } = useNewPatterns(patternKeys(found));
  const isNew = fresh.length > 0;
  // New ones go to the top, so the one being announced is the one in view.
  const ordered = [...found].sort(
    (a, b) => Number(fresh.includes(patternKeys([b])[0])) - Number(fresh.includes(patternKeys([a])[0]))
  );
  const shown = open ? ordered : ordered.slice(0, 1);
  const tone = isNew ? 'brandInk' : 'ink';
  const link = isNew ? 'brandInk' : 'accent';
  return (
    <Card tone={isNew ? 'brand' : 'surface'}>
      <AppText variant={isNew ? 'title' : 'heading'} tone={tone} accessibilityRole="header">
        {isNew ? (first ? 'Your first pattern' : 'A new pattern') : 'What lines up for you'}
      </AppText>
      {shown.map((pattern) => (
        <AppText key={patternKeys([pattern])[0]} tone={tone}>
          {pattern.text}
        </AppText>
      ))}
      <AppText variant="small" tone={isNew ? 'brandInk' : 'muted'}>
        From your last {windowDays} days of records. This shows what happened together, not what caused it.
      </AppText>
      <View style={styles.links}>
        {found.length > 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            hitSlop={12}
            onPress={() => setOpen(!open)}>
            <AppText variant="label" tone={link}>
              {open ? 'Show less' : `Show ${found.length - 1} more`}
            </AppText>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="link" hitSlop={12} onPress={() => openWebPage(webUrl(evidenceLink))}>
          <AppText variant="label" tone={link}>
            The research behind this
          </AppText>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 10,
    marginVertical: Spacing.one,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: Colors.accent,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.four,
    marginTop: Spacing.one,
  },
});
