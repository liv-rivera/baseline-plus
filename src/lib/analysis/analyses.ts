import { FLARE_RULES, findFlares, type FlareInput, type FlareResult } from "../flares";
import { symptomInsights, type InsightResult } from "../symptomInsights";
import { addDays, trainingResponse, type TrainingResponse } from "../trainingResponse";

// Every analysis the app runs on someone's own records. The server runs these and saves the
// results (analysisResults.ts); /demo runs them on sample records. Pure functions, no database.
//
// To change a method, raise its version. Saved results from an older version are then replaced.

/** `metrics` with imported workouts merged in, and `checkIns` with imported symptoms merged in. */
export type AnalysisInput = FlareInput;

export type Analyses = {
  /** What symptoms do on a bigger training day and the three days after. */
  afterTraining: TrainingResponse;
  /** Where symptoms line up with sleep, HRV and resting heart rate. */
  linesUp: InsightResult;
  /** Past and current flares, and whether anything reliably came before them. */
  flares: FlareResult;
};
export type AnalysisName = keyof Analyses;

type Method<Name extends AnalysisName> = { version: number; run: (input: AnalysisInput) => Analyses[Name] };

export const METHODS: { [Name in AnalysisName]: Method<Name> } = {
  afterTraining: { version: 1, run: trainingResponse },
  linesUp: { version: 2, run: symptomInsights },
  flares: { version: 1, run: findFlares },
};

export const NO_ANALYSES: Analyses = {
  afterTraining: { basis: "minutes", middle: null, curves: [], groups: [], sessions: [] },
  linesUp: { status: "collecting", days: 0 },
  flares: { status: "collecting", days: 0 },
};

export const runAnalyses = (input: AnalysisInput): Analyses => ({
  afterTraining: METHODS.afterTraining.run(input),
  linesUp: METHODS.linesUp.run(input),
  flares: METHODS.flares.run(input),
});

// Flares go back the furthest: a year, plus the days before it that say what was usual.
// The other analyses look at the last 90 days.
const DAYS_USED = FLARE_RULES.windowDays + FLARE_RULES.usualDays;

/** The date of the newest check-in, which every analysis counts back from. Null without any. */
export const newestCheckIn = ({ checkIns }: Pick<AnalysisInput, "checkIns">) =>
  checkIns.reduce<string | null>((newest, c) => (newest === null || c.date > newest ? c.date : newest), null);

/** Only the days an analysis reads, so editing an old day doesn't make a saved result look out of date. */
export function recentDays(input: AnalysisInput): AnalysisInput {
  const end = newestCheckIn(input);
  if (!end) return { metrics: [], checkIns: [], vitals: [] };
  const from = addDays(end, -DAYS_USED);
  const recent = <T extends { date: string }>(rows: T[]) => rows.filter((row) => row.date >= from);
  return { ...input, metrics: recent(input.metrics), checkIns: recent(input.checkIns), vitals: recent(input.vitals) };
}
