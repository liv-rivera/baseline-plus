import "server-only";
import { readAnalyses, readAnalysisInput } from "./analysis/analysisResults";
import { checkInNote, type CheckInNote } from "./checkInNote";
import { listCheckInFields } from "./checkIns";
import { getDatabasePool } from "./database";
import { EVIDENCE, researchLink } from "./research/library";
import { daysWithReadings, INSIGHT_RULES, scoresOf, type SymptomInsight } from "./symptomInsights";

// What the phone app gives back after a check-in: a line about the day, and how close the person
// is to their first pattern.

export type CheckInProgress = {
  date: string;
  /** Days with a check-in, ever. It only goes down when a day is deleted. */
  checkIns: number;
  /** Null when the date has no check-in. */
  note: CheckInNote | null;
  patterns: {
    status: "collecting" | "ready";
    /** Days with a 1-to-5 score, out of the last `windowDays`. */
    days: number;
    needsDays: number;
    windowDays: number;
    /** Whether the date asked about is one of those days. */
    dateCounts: boolean;
    /** Days with both a score and a sleep or heart reading, for whichever reading has the most. */
    readingDays: number;
    needsReadingDays: number;
    found: Array<Pick<SymptomInsight, "factor" | "field" | "text">>;
    /** The research behind the comparison, as a path on the website. */
    evidenceLink: string;
  };
};

export async function readCheckInProgress(owner: string, date: string): Promise<CheckInProgress> {
  const [input, fields, total] = await Promise.all([
    readAnalysisInput(owner),
    listCheckInFields(owner, { includeRetired: true }),
    getDatabasePool().query<{ days: number; saved: boolean }>(
      "SELECT count(*)::int AS days, COALESCE(bool_or(local_date = $2), false) AS saved FROM daily_check_ins WHERE user_id = $1",
      [owner, date],
    ),
  ]);
  const { linesUp } = await readAnalyses(owner, input);
  const { days: checkIns, saved } = total.rows[0];
  const day = input.checkIns.find((c) => c.date === date);
  return {
    date,
    checkIns,
    // A symptom imported from Apple Health isn't a check-in.
    note: saved ? checkInNote(input.checkIns, fields, date, checkIns) : null,
    patterns: {
      status: linesUp.status,
      days: linesUp.days,
      needsDays: INSIGHT_RULES.minDays,
      windowDays: INSIGHT_RULES.windowDays,
      dateCounts: day !== undefined && scoresOf(day).size > 0,
      readingDays: daysWithReadings(input),
      needsReadingDays: INSIGHT_RULES.minPerGroup * 2,
      found: linesUp.status === "ready" ? linesUp.insights.map(({ factor, field, text }) => ({ factor, field, text })) : [],
      evidenceLink: researchLink(EVIDENCE.linesUp[0]),
    },
  };
}
