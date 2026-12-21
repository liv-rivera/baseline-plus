import "server-only";
import type { DayCheckIn } from "@/types/metrics";
import { CHECK_IN_JSON } from "./checkInJson";
import { listCheckInFields, readCheckIn, type SavedCheckIn } from "./checkIns";
import { buildPrompts, isPromptDate, metricChange, type CheckInPrompt } from "./checkInPrompts";
import type { PromptMetric } from "./checkInValues";
import { getDatabasePool } from "./database";
import { checkInLine, type ReadinessBand } from "./dashboardStats";
import { recentCheckIns } from "./journal";
import { readDailyMetrics } from "./metricsRepository";
import { readPromptHistory } from "./promptHistory";
import { dayHeadline } from "./symptomStatus";

// "Today" for the phone app (T275, read by T281): the readiness line from the dashboard hero,
// the day's totals, HRV / resting heart rate / sleep against their usual range, and the check-in.

export type VitalReading = {
  value: number;
  /** "usual", "below" or "above" the middle 80% of the 28 days before; "unknown" with under 14 days. */
  status: "usual" | "below" | "above" | "unknown";
  low: number | null;
  high: number | null;
};

export type TodaySummary = {
  date: string;
  /** The newest date that has daily totals, so the app can say how fresh the numbers are. */
  latestMetricsDate: string | null;
  metrics: {
    steps: number | null;
    moveCalories: number | null;
    restMinutes: number | null;
    breatheMinutes: number | null;
    readinessScore: number | null;
    source: string | null;
  } | null;
  readiness: ReadinessBand & { score: number | null };
  vitals: Record<"hrv" | "restingHeartRate" | "sleepMinutes", VitalReading | null>;
  checkIn: (SavedCheckIn & { summary: string | null }) | null;
  prompts: CheckInPrompt[];
};

const VITALS: Array<[PromptMetric, keyof TodaySummary["vitals"]]> = [
  ["hrv", "hrv"],
  ["resting_heart_rate", "restingHeartRate"],
  ["sleep_duration", "sleepMinutes"],
];

export async function readTodaySummary(owner: string, date: string, now = new Date()): Promise<TodaySummary> {
  const [rows, history, fields, saved, line, checkIns] = await Promise.all([
    readDailyMetrics(owner),
    readPromptHistory(owner, date),
    listCheckInFields(owner),
    readCheckIn(owner, date),
    getDatabasePool().query<{ check_in: DayCheckIn }>(
      `SELECT ${CHECK_IN_JSON} AS check_in FROM daily_check_ins c WHERE c.user_id = $1 AND c.local_date = $2`,
      [owner, date],
    ),
    recentCheckIns(owner, 365),
  ]);

  // Only days up to the requested one count, so asking about an earlier day matches what it showed then.
  const upTo = rows.filter((row) => row.date <= date);
  const day = upTo.find((row) => row.date === date);
  const band = dayHeadline(
    upTo,
    day ?? { date, readinessScore: null },
    checkIns.filter((c) => c.date <= date),
  );

  const vitals = {} as TodaySummary["vitals"];
  for (const [metric, key] of VITALS) {
    const today = history[metric].find((d) => d.date === date);
    if (!today) {
      vitals[key] = null;
      continue;
    }
    const change = metricChange(history[metric], date);
    vitals[key] =
      change.status === "usual" || change.status === "below" || change.status === "above"
        ? { value: today.value, status: change.status, low: change.low, high: change.high }
        : { value: today.value, status: "unknown", low: null, high: null };
  }

  return {
    date,
    latestMetricsDate: rows.length ? rows[rows.length - 1].date : null,
    metrics: day
      ? {
          steps: day.steps,
          moveCalories: day.moveCalories,
          restMinutes: day.restMinutes,
          breatheMinutes: day.breatheMinutes,
          readinessScore: day.readinessScore,
          source: day.source ?? null,
        }
      : null,
    readiness: { ...band, score: day?.readinessScore ?? null },
    vitals,
    checkIn: saved ? { ...saved, summary: checkInLine(line.rows[0]?.check_in) } : null,
    prompts: isPromptDate(date, now) ? buildPrompts(date, history, fields) : [],
  };
}
