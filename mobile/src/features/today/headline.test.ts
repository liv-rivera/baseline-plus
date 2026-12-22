import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { TodaySummary, VitalReading } from '../../lib/types.ts';
import { todayHeadline } from './headline.ts';

const none: TodaySummary['readiness'] = { tone: 'none', headline: 'No readiness score today', detail: '', versusMedian: null, score: null };
const reading = (status: VitalReading['status']): VitalReading => ({ value: 50, status, low: 40, high: 60 });
const noVitals = { hrv: null, restingHeartRate: null, sleepMinutes: null };

test('the server’s line wins when there is a score or symptoms are up', () => {
  const line = todayHeadline({
    readiness: { ...none, tone: 'low', headline: 'Symptoms are up', detail: 'Dizziness was 4 out of 5.' },
    vitals: { ...noVitals, hrv: reading('usual') },
    latestMetricsDate: '2026-12-21',
  });
  assert.equal(line.title, 'Symptoms are up');
});

test('without a score it compares the readings with the usual range', () => {
  const usual = todayHeadline({
    readiness: none,
    vitals: { hrv: reading('usual'), restingHeartRate: reading('usual'), sleepMinutes: null },
    latestMetricsDate: '2026-12-21',
  });
  assert.equal(usual.title, 'In your usual range');
  assert.equal(usual.detail, 'HRV and resting heart rate are where they normally sit for you.');

  const outside = todayHeadline({
    readiness: none,
    vitals: { hrv: reading('usual'), restingHeartRate: reading('above'), sleepMinutes: reading('below') },
    latestMetricsDate: '2026-12-21',
  });
  assert.equal(outside.title, 'Two readings are unusual');
  assert.equal(outside.detail, 'Sleep is lower than usual and resting heart rate is higher than usual.');

  const together = todayHeadline({
    readiness: none,
    vitals: { hrv: reading('below'), restingHeartRate: null, sleepMinutes: reading('below') },
    latestMetricsDate: '2026-12-21',
  });
  assert.equal(together.detail, 'HRV and sleep are lower than usual.');
});

test('says so when there is nothing to compare', () => {
  assert.equal(todayHeadline({ readiness: none, vitals: noVitals, latestMetricsDate: null }).title, 'No readings yet today');
  assert.match(todayHeadline({ readiness: none, vitals: noVitals, latestMetricsDate: '2026-12-18' }).detail, /Fri, Dec 18/);
  assert.equal(
    todayHeadline({ readiness: none, vitals: { ...noVitals, hrv: reading('unknown') }, latestMetricsDate: '2026-12-21' }).title,
    'Learning your usual range'
  );
});
