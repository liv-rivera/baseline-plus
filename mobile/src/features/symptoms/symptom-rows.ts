import { addDays } from '../../lib/dates.ts';
import type { DayAnswers } from '../../lib/types.ts';

export type SymptomRow = {
  field: string;
  /** One 1-to-5 answer per day, oldest first. null = no answer. */
  values: (number | null)[];
  /** Average of the latest 7 days and the 7 before, null with fewer than 3 answers. */
  week: number | null;
  previousWeek: number | null;
};

/** The 1-to-5 answers on a check-in. Yes/no, faces and amounts are left out, as on the website. */
function scoresOf({ checkIn }: DayAnswers): Map<string, number> {
  const scores = new Map<string, number>();
  if (checkIn.energy !== null) scores.set('Energy', checkIn.energy);
  if (checkIn.soreness !== null) scores.set('Soreness', checkIn.soreness);
  for (const s of checkIn.symptoms ?? []) if (s.kind === 'score' && typeof s.value === 'number') scores.set(s.label, s.value);
  return scores;
}

/** Each 1-to-5 field over the last `days` days ending on `end`. Matches symptomRows on the website. */
export function symptomRows(checkIns: DayAnswers[], end: string, days: number): SymptomRow[] {
  const byDate = new Map(checkIns.map((c) => [c.date, scoresOf(c)]));
  const average = (field: string, back: number) => {
    const values = Array.from({ length: 7 }, (_, i) => byDate.get(addDays(end, -(back + i)))?.get(field)).filter(
      (v) => v !== undefined
    );
    return values.length < 3 ? null : values.reduce((sum, v) => sum + v, 0) / values.length;
  };
  const dates = Array.from({ length: days }, (_, i) => addDays(end, i - days + 1));
  const fields = [...new Set(dates.flatMap((date) => [...(byDate.get(date)?.keys() ?? [])]))];
  return fields.map((field) => ({
    field,
    values: dates.map((date) => byDate.get(date)?.get(field) ?? null),
    week: average(field, 0),
    previousWeek: average(field, 7),
  }));
}

/** "+1.2", "−0.4" or "0". */
export const signed = (value: number) =>
  Math.abs(value) < 0.05 ? '0' : `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(1)}`;
