import { INSIGHT_RULES, symptomInsights, type InsightInput, type InsightResult } from "../symptomInsights";
import { addDays, RESPONSE_RULES, trainingResponse, type TrainingResponse } from "../trainingResponse";

// Every analysis the app runs on someone's own records. The server runs these and saves the
// results (analysisResults.ts); /demo runs them on sample records. Pure functions, no database.
//
// To change a method, raise its version. Saved results from an older version are then replaced.

/** `metrics` with imported workouts merged in, and `checkIns` with imported symptoms merged in. */
export type AnalysisInput = InsightInput;

export type Analyses = {
  /** What symptoms do on a bigger training day and the three days after. */
  afterTraining: TrainingResponse;
  /** Where symptoms line up with sleep, HRV and resting heart rate. */
  linesUp: InsightResult;
};
export type AnalysisName = keyof Analyses;

type Method<Name extends AnalysisName> = { version: number; run: (input: AnalysisInput) => Analyses[Name] };

export const METHODS: { [Name in AnalysisName]: Method<Name> } = {
  afterTraining: { version: 1, run: trainingResponse },
  linesUp: { version: 2, run: symptomInsights },
};

export const NO_ANALYSES: Analyses = {
  afterTraining: { basis: "minutes", middle: null, curves: [], groups: [], sessions: [] },
  linesUp: { status: "collecting", days: 0 },
};

export const runAnalyses = (input: AnalysisInput): Analyses => ({
  afterTraining: METHODS.afterTraining.run(input),
  linesUp: METHODS.linesUp.run(input),
});

// Both analyses look at 90 days, plus a few days before the window to see where symptoms started.
const DAYS_USED = Math.max(INSIGHT_RULES.windowDays, RESPONSE_RULES.windowDays) + 10;

/** The date of the newest check-in, which every analysis counts back from. Null without any. */
export const newestCheckIn = ({ checkIns }: Pick<AnalysisInput, "checkIns">) =>
  checkIns.reduce<string | null>((newest, c) => (newest === null || c.date > newest ? c.date : newest), null);

/** Only the days an analysis reads, so editing an old day doesn't make a saved result look out of date. */
export function recentDays(input: AnalysisInput): AnalysisInput {
  const end = newestCheckIn(input);
  if (!end) return { metrics: [], checkIns: [], vitals: [] };
  const from = addDays(end, -DAYS_USED);
  const recent = <T extends { date: string }>(rows: T[]) => rows.filter((row) => row.date >= from);
  return { metrics: recent(input.metrics), checkIns: recent(input.checkIns), vitals: recent(input.vitals) };
}
