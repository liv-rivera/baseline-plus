import { median, readinessBand, type ReadinessBand } from "./dashboardStats";
import { scoresOf, trainingMinutes } from "./symptomInsights";
import { addDays, flaresOf } from "./trainingResponse";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";

// Lets a check-in outrank the readiness score. In studies of athletes, how people said they felt
// tracked training better than device measures did, and "Ready to train" is the wrong thing to
// say to someone who just marked a flare.

/** Check-in fields that only people tracking crashes have (the ME/CFS and Long COVID set). */
const CRASH_LABELS = ["crash today", "crash symptoms", "stayed within my limits"];

/** True when a recent check-in has a crash field, so the wording never points towards doing more. */
export function tracksCrashes(checkIns: DatedCheckIn[], date: string): boolean {
  const from = addDays(date, -89);
  return checkIns.some((c) => c.date >= from && c.date <= date && c.checkIn.symptoms?.some((s) => CRASH_LABELS.includes(s.label.toLowerCase())));
}

export type RaisedSymptom = { field: string; value: number; usual: number | null };

/**
 * Scores on `date` that are clearly worse than the 28 days before: two points past the person's
 * own middle value, or one point when that makes it a 4. A 5 always counts. Energy runs the other way.
 */
export function raisedSymptoms(checkIns: DatedCheckIn[], date: string): RaisedSymptom[] {
  const day = checkIns.find((c) => c.date === date);
  if (!day) return [];
  const from = addDays(date, -28);
  const earlier = checkIns.filter((c) => c.date >= from && c.date < date).map(scoresOf);
  return [...scoresOf(day)]
    .flatMap(([field, value]) => {
      const past = earlier.map((s) => s.get(field)).filter((v): v is number => v !== undefined);
      const usual = past.length < 4 ? null : median(past);
      const bad = field === "Energy" ? 6 - value : value;
      const above = usual === null ? 0 : field === "Energy" ? usual - value : value - usual;
      return bad === 5 || above >= 2 || (bad >= 4 && above >= 1) ? [{ field, value, usual, above }] : [];
    })
    .sort((a, b) => b.above - a.above)
    .map(({ field, value, usual }) => ({ field, value, usual }));
}

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

/**
 * The dashboard's headline. Starts from the readiness score, then lets the newest check-in
 * change it. A check-in from before the latest record is ignored: it's about another day.
 */
export function dayHeadline(rows: DailyMetrics[], latest: Pick<DailyMetrics, "date" | "readinessScore">, checkIns: DatedCheckIn[]): ReadinessBand {
  const band = readinessBand(rows, latest);
  const newest = checkIns.reduce<DatedCheckIn | null>((a, c) => (c.date >= latest.date && (!a || c.date > a.date) ? c : a), null);
  if (newest) {
    const flares = flaresOf(newest);
    const raised = raisedSymptoms(checkIns, newest.date);
    if (flares.length || raised.length) {
      const [first, ...others] = raised;
      const day = newest.date === latest.date ? "" : ` on ${weekday(newest.date)}`;
      const more = others.length ? ` ${others.length} other ${others.length === 1 ? "score is" : "scores are"} worse than usual too.` : "";
      const what = first
        ? `${first.field} was ${first.value} out of 5${day}${first.usual === null ? "" : `, and it's usually ${first.usual}`}.${more}`
        : `You answered yes to “${flares[0]}”${day}.`;
      return {
        ...band,
        tone: "low",
        headline: flares.length ? "Go by your symptoms" : "Symptoms are up",
        detail: latest.readinessScore === null ? what : `${what} That says more than a readiness score of ${latest.readinessScore}.`,
      };
    }
  }
  if (!tracksCrashes(checkIns, newest?.date ?? latest.date)) return band;
  // Symptoms can arrive 12 to 48 hours after activity, so name a recent bigger day.
  const sizes = rows.map((row) => ({ date: row.date, minutes: trainingMinutes(row) }));
  const middle = median(sizes.map((s) => s.minutes).filter(Boolean));
  const day = newest?.date ?? latest.date;
  const recent = middle === null ? undefined : sizes.find((s) => s.minutes > middle && s.date < day && s.date >= addDays(day, -2));
  const reminder = recent ? ` Symptoms from ${weekday(recent.date)}’s session can still show up.` : "";
  return {
    ...band,
    headline: band.tone === "good" ? "Readiness is good" : band.headline,
    detail: `${band.detail}${band.tone === "good" ? " Your energy limits still come first." : ""}${reminder}`,
  };
}
