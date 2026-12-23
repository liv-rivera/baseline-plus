import { SYMPTOM_SCORE_LABELS, type CheckInField } from "./checkInValues";
import { median } from "./dashboardStats";
import { scoresOf } from "./symptomInsights";
import { raisedSymptoms, tracksCrashes } from "./symptomStatus";
import { addDays, flaresOf } from "./trainingResponse";
import type { DatedCheckIn } from "@/types/metrics";

// The one line the phone shows straight after a check-in, so each one gives something back.
// Pure functions, no database.
//
// The rules:
// - It rewards checking in, never training or a "good" score. A hard day gets a thank-you and no numbers.
// - It describes the person's own answers. It never says why, what comes next or what to do.
// - There are no streaks, and a missed day is never mentioned.

export type CheckInNote = {
  kind: "hard_day" | "steadier" | "easier" | "best" | "better" | "usual" | "count";
  text: string;
};

const RULES = {
  /** Answers needed in each of the two weeks being compared. */
  minPerWeek: 4,
  /** Smallest drop in spread (standard deviation, in points) that counts as steadier. */
  minSteadier: 0.4,
  /** Smallest move in a week's average, in points, that counts as easier. */
  minEasier: 0.5,
  /** Earlier answers needed in the two weeks before "highest in two weeks" means something. */
  minForBest: 7,
  /** Earlier answers needed in the 28 days before to know what's usual. */
  minForUsual: 7,
} as const;

/**
 * Whether we know which end of a 1-to-5 field is the hard one. Someone's own field can run either
 * way (5 can be "Great"), so only built-in fields, starter sets and the standard descriptions count.
 */
export const knownDirection = (field: CheckInField) =>
  field.kind === "score" &&
  (field.systemKey !== null || field.preset !== null || field.scoreLabels?.join("|") === SYMPTOM_SCORE_LABELS.join("|"));

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const spread = (values: number[]) => {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
};
/** Higher is harder, whichever way the field runs. */
const hardness = (field: string, score: number) => (field === "Energy" ? 6 - score : score);

export const countText = (count: number) =>
  count === 1 ? "That's your first check-in. Your baseline starts here." : `That's ${count} check-ins so far. Every one adds to your picture.`;

/** Null when the day has no check-in. `count` is how many days have one in all. */
export function checkInNote(all: DatedCheckIn[], fields: CheckInField[], date: string, count: number): CheckInNote | null {
  if (!all.some((c) => c.date === date)) return null;
  const known = new Set(fields.filter(knownDirection).map((f) => f.label));
  const checkIns = all
    .filter((c) => c.date <= date)
    .map((c) => ({ ...c, checkIn: { ...c.checkIn, symptoms: c.checkIn.symptoms?.filter((s) => s.kind !== "score" || known.has(s.label)) } }));
  const today = checkIns.find((c) => c.date === date)!;

  if (flaresOf(today).length || raisedSymptoms(checkIns, date).length)
    return { kind: "hard_day", text: "Thanks for checking in on a harder day. It counts just as much as an easy one." };

  const scores = new Map(checkIns.map((c) => [c.date, scoresOf(c)]));
  /** Answers from `from` to `to` days before the date. */
  const between = (field: string, from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => scores.get(addDays(date, -(from + i)))?.get(field)).filter((v): v is number => v !== undefined);

  const found: CheckInNote[] = [];
  const usual: CheckInNote[] = [];
  const crashes = tracksCrashes(checkIns, date);
  for (const [field, score] of scoresOf(today)) {
    const week = between(field, 0, 6);
    const before = between(field, 7, 13);
    if (Math.min(week.length, before.length) >= RULES.minPerWeek) {
      const harder = hardness(field, mean(week)) - hardness(field, mean(before));
      if (harder <= -RULES.minEasier)
        found.push({
          kind: "easier",
          text: `${field} has averaged ${mean(week).toFixed(1)} over the past 7 days, ${field === "Energy" ? "up" : "down"} from ${mean(before).toFixed(1)} the week before.`,
        });
      // Steady only counts as good news when the week wasn't harder.
      else if (harder <= 0 && spread(before) - spread(week) >= RULES.minSteadier)
        found.push({ kind: "steadier", text: `${field} has been steadier over the past 7 days than the week before.` });
    }
    const lately = between(field, 1, 13).map((v) => hardness(field, v));
    // Left out, like "better" below, for anyone tracking crashes: a high point is the wrong thing to cheer when they're pacing.
    if (!crashes && lately.length >= RULES.minForBest && hardness(field, score) < Math.min(...lately))
      found.push({ kind: "best", text: `That's your ${field === "Energy" ? "highest" : "lowest"} ${field} score in two weeks.` });
    const month = between(field, 1, 28);
    if (month.length < RULES.minForUsual) continue;
    const harder = hardness(field, score) - hardness(field, median(month)!);
    if (Math.abs(harder) <= 0.5) usual.push({ kind: "usual", text: `${field} is about where it usually is for you.` });
    else if (harder < 0 && !crashes) usual.push({ kind: "better", text: `${field} is a bit ${field === "Energy" ? "higher" : "lower"} than usual for you today.` });
  }

  // Take turns by date, so two weeks in a row don't read the same. Editing the same day keeps its turn.
  const pick = (notes: CheckInNote[]) => notes[Math.floor(Date.parse(`${date}T12:00:00Z`) / 86_400_000) % notes.length];
  return pick(found) ?? pick(usual) ?? { kind: "count", text: countText(count) };
}
