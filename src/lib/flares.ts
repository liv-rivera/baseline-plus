import { median } from "./dashboardStats";
import { scoresOf, trainingMinutes, type InsightInput } from "./symptomInsights";
import { addDays, flaresOf } from "./trainingResponse";
import type { DatedCheckIn, DayVitals } from "@/types/metrics";

// Finds flares in someone's own check-ins, and tests whether anything reliably came before them.
// Pure functions, no advice.
//
// Finding a flare:
// - Each answer is compared with the person's own middle answer over the six weeks before it.
// - A harder day is one where the answers are, on average, clearly further from usual than this
//   person's days normally vary, and at least two symptoms are up by a point or more.
// - Three harder days within five make a flare. It ends once two check-ins in a row aren't harder.
// - What someone says about the day comes first. "Flare today: yes" is a flare whatever the scores
//   say, and "no" means the day isn't counted.
// - Soreness is left out, because two or three days of it after training is normal.
//
// Early signs:
// - docs/flares.md has the test of this on real symptom diaries. Warnings from scores alone were
//   wrong about five times in six, so nothing is assumed to work.
// - The signs are fixed beforehand (symptoms up, HRV down, resting heart rate up, all against the
//   person's own usual), so there is nothing to fit to a handful of flares.
// - They are tried out on the person's own past first, and shown only if they were followed by a
//   flare often enough, caught enough flares, and beat luck.

export const FLARE_RULES = {
  windowDays: 365,
  /** Days before each day that say what's usual. */
  usualDays: 42,
  /** Earlier answers needed before a symptom counts, and earlier readings before a heart reading does. */
  minUsual: 10,
  /** Smallest average rise, in points, that can make a day harder. */
  minShift: 0.5,
  /** And how many times the person's own day-to-day spread it has to be. */
  minSpreads: 1.5,
  /** With only one symptom answered there's nothing to back it up, so it has to move further. */
  minShiftAlone: 1.5,
  minRaised: 2,
  /** A flare needs this many harder days, counting the first, before `startWithin` more days have passed. */
  startDays: 3,
  startWithin: 4,
  /** Check-ins in a row that aren't harder before a flare is over. */
  endAfter: 2,
  /** Days without a harder day before a flare is over anyway, for people who stop checking in. */
  maxGap: 5,
} as const;

export const EARLY_SIGN_RULES = {
  /** How far ahead to look for a flare. */
  aheadDays: 5,
  /** Signs are averaged over this many days, so one bad night isn't a sign. */
  averageDays: 3,
  /** Average distance from usual, in the person's own day-to-day spreads. */
  minSigns: 1,
  minFlares: 5,
  /** How many times the signs have to have shown up. */
  minTimes: 6,
  /** Right at least this share of the time, and before at least this share of flares. */
  minRight: 1 / 3,
  minCaught: 1 / 3,
  maxLuck: 0.05,
  minSlide: 7,
} as const;

export type Flare = {
  start: string;
  /** The last harder day so far. */
  end: string;
  days: number;
  /** True when it hasn't ended as of the newest check-in. */
  ongoing: boolean;
  /** True when the person marked it themselves on at least one day. */
  marked: boolean;
  /** The symptoms that rose most, highest first. */
  fields: string[];
  /** Days with a recorded training session during it. */
  trainedDays: number;
};

export type EarlySigns =
  /** Not enough past flares, or the signs haven't come up often enough, to test them. */
  | { status: "collecting"; flares: number }
  | {
      status: "tested";
      /** Whether they held up. When false the app says so, and never shows `now`. */
      reliable: boolean;
      flares: number;
      /** Flares that had the signs in the days before. */
      caught: number;
      /** Times the signs came up, and how many of those had a flare in the next few days. */
      times: number;
      followed: number;
      /** Whether the newest check-in has them. Always false unless they're reliable. */
      now: boolean;
    };

/** Signs that came up this often and were right this often, in words the website and the phone app share. */
export function earlySignsText(signs: EarlySigns): string {
  if (signs.status === "collecting")
    return signs.flares < EARLY_SIGN_RULES.minFlares
      ? `Testing for early signs takes at least ${EARLY_SIGN_RULES.minFlares} past flares. There ${signs.flares === 1 ? "is 1" : `are ${signs.flares || "none"}`} in your last year of check-ins.`
      : "Your symptoms and heart readings haven't moved together often enough before now to test for early signs.";
  const { times, followed, reliable, now } = signs;
  const record = `They came up ${times} times in your last year, and a flare started within ${EARLY_SIGN_RULES.aheadDays} days after ${followed || "none"} of them.`;
  if (!reliable)
    return `We tested whether rising symptoms, lower HRV and a higher resting heart rate came before your flares. ${record} That isn't reliable enough, so the app won't show them as a sign.`;
  if (now) return `The last few days look like the days before some of your past flares. ${record.replace("They", "These signs")} It's a pattern in your records, not a forecast.`;
  return `Rising symptoms, lower HRV and a higher resting heart rate have come before some of your flares. ${record} They aren't there in your newest check-in.`;
}

export type FlareResult =
  | { status: "collecting"; days: number }
  | {
      status: "ready";
      days: number;
      /** Newest first. */
      flares: Flare[];
      /** Middle length in days of the flares that have ended. */
      usualLength: number | null;
      earlySigns: EarlySigns & { text: string };
    };

/** `unclearFields` are the person's own scores where we don't know whether 5 is the good or the bad end. */
export type FlareInput = InsightInput & { unclearFields?: string[] };

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const spreadOf = (values: number[]) => {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
};
const isNumber = (value: number | null | undefined): value is number => typeof value === "number";

/** "yes" or "no" when the person answered a flare or crash question that day. */
export function ownWord(checkIn: DatedCheckIn): "yes" | "no" | null {
  if (flaresOf(checkIn).length) return "yes";
  // A "no" to a migraine attack isn't a "no" to a flare.
  return checkIn.checkIn.symptoms?.some((s) => s.kind === "yes_no" && !s.value && ["flare today", "crash today"].includes(s.label.toLowerCase())) ? "no" : null;
}

type Day = {
  /** Average points above usual across the symptoms answered. Null without enough history. */
  shift: number | null;
  /** The same in the person's own day-to-day spreads. */
  spreads: number | null;
  harder: boolean;
  /** Points above usual for each symptom that's up. */
  raised: Map<string, number>;
  /** The person's own yes. */
  marked: boolean;
};

/** Every calendar day from `from` to `end`, compared with the person's own usual. Null when there was no check-in. */
function compareDays(checkIns: DatedCheckIn[], unclear: Set<string>, calendar: string[]): Array<Day | null> {
  const { usualDays, minUsual, minShift, minSpreads, minShiftAlone, minRaised } = FLARE_RULES;
  // Higher is harder. Energy runs the other way.
  const answers = new Map(
    checkIns.map((c) => [
      c.date,
      new Map([...scoresOf(c)].filter(([field]) => field !== "Soreness" && !unclear.has(field)).map(([field, v]) => [field, field === "Energy" ? 6 - v : v])),
    ]),
  );
  const words = new Map(checkIns.map((c) => [c.date, ownWord(c)]));
  return calendar.map((date) => {
    const today = answers.get(date);
    if (!today) return null;
    const word = words.get(date) ?? null;
    const before = Array.from({ length: usualDays }, (_, i) => answers.get(addDays(date, -1 - i))).filter((a) => a !== undefined);
    const rises = [...today].flatMap(([field, value]) => {
      const past = before.map((a) => a.get(field)).filter(isNumber);
      return past.length < minUsual ? [] : [[field, value - median(past)!] as const];
    });
    const raised = new Map(rises.filter(([, by]) => by >= 1));
    if (!rises.length) return { shift: null, spreads: null, harder: word === "yes", raised, marked: word === "yes" };
    const shift = mean(rises.map(([, by]) => by));
    const spread = spreadOf(before.filter((a) => a.size > 0).map((a) => mean([...a.values()])));
    const clear = shift >= Math.max(minShift, minSpreads * spread);
    const backed = rises.length === 1 ? shift >= minShiftAlone : raised.size >= minRaised;
    return { shift, spreads: shift / Math.max(spread, minShift / 2), harder: word === "yes" || (word === null && clear && backed), raised, marked: word === "yes" };
  });
}

type Run = { from: number; to: number; ongoing: boolean };

/** Groups harder days into flares. Works on day numbers along the calendar. */
function groupDays(days: Array<Day | null>): Run[] {
  const { startDays, startWithin, endAfter, maxGap } = FLARE_RULES;
  const runs: Run[] = [];
  let i = 0;
  while (i < days.length) {
    const starts = days[i]?.harder && (days[i]!.marked || days.slice(i, i + 1 + startWithin).filter((d) => d?.harder).length >= startDays);
    if (!starts) {
      i++;
      continue;
    }
    let to = i;
    let easier = 0;
    let j = i + 1;
    for (; j < days.length && easier < endAfter && j - to <= maxGap; j++) {
      if (!days[j]) continue;
      if (days[j]!.harder) {
        to = j;
        easier = 0;
      } else easier++;
    }
    runs.push({ from: i, to, ongoing: j >= days.length && easier < endAfter && j - to <= maxGap });
    i = to + 1;
  }
  return runs;
}

/** Each day's reading against the person's own usual, in day-to-day spreads. */
function readingSpreads(vitals: DayVitals[], pick: (v: DayVitals) => number | null, calendar: string[]) {
  const values = new Map(vitals.map((v) => [v.date, pick(v)]));
  return calendar.map((date) => {
    const value = values.get(date);
    if (!isNumber(value)) return null;
    const past = Array.from({ length: FLARE_RULES.usualDays }, (_, i) => values.get(addDays(date, -1 - i))).filter(isNumber);
    if (past.length < FLARE_RULES.minUsual) return null;
    const usual = median(past)!;
    // A floor of 2% keeps readings that barely move from turning a tiny change into a big one.
    return (value - usual) / Math.max(spreadOf(past), usual * 0.02, 0.01);
  });
}

/** Days that have the signs: the average over the last few days, across whatever was recorded. */
function signDays(series: Array<Array<number | null>>, length: number): boolean[] {
  const { averageDays, minSigns } = EARLY_SIGN_RULES;
  return Array.from({ length }, (_, i) => {
    const signals = series.flatMap((s) => {
      const recent = s.slice(Math.max(0, i - averageDays + 1), i + 1).filter(isNumber);
      return recent.length ? [mean(recent)] : [];
    });
    return signals.length > 0 && mean(signals) >= minSigns;
  });
}

/** Days in a flare, and the few after it whose averages still include flare days. */
function flareDays(runs: Run[], length: number) {
  const days = new Array<boolean>(length).fill(false);
  for (const { from, to } of runs) days.fill(true, from, to + EARLY_SIGN_RULES.averageDays);
  return days;
}

/** How the signs did against the flares that followed, with the signs moved `slide` days along the calendar. */
function score(signs: boolean[], days: Array<Day | null>, runs: Run[], slide = 0) {
  const { aheadDays } = EARLY_SIGN_RULES;
  const length = signs.length;
  const inFlare = flareDays(runs, length);
  const starts = new Set(runs.map((r) => r.from));
  const shown = (i: number) => !inFlare[i] && !days[i]?.harder && signs[(i + slide) % length];
  let times = 0;
  let followed = 0;
  // Several days in a row with the signs count once, from the first.
  // The last few days are left out: what followed them isn't known yet.
  for (let i = 0; i < length - aheadDays; i++) {
    if (!shown(i) || (i > 0 && shown(i - 1))) continue;
    times++;
    if (Array.from({ length: aheadDays }, (_, k) => i + 1 + k).some((d) => starts.has(d))) followed++;
  }
  const caught = runs.filter(({ from }) => Array.from({ length: aheadDays }, (_, k) => from - 1 - k).some((d) => d >= 0 && shown(d))).length;
  return { times, followed, caught };
}

function testEarlySigns(signs: boolean[], days: Array<Day | null>, runs: Run[]): EarlySigns {
  const { minFlares, minTimes, minRight, minCaught, maxLuck, minSlide } = EARLY_SIGN_RULES;
  const real = score(signs, days, runs);
  if (runs.length < minFlares || real.times < minTimes) return { status: "collecting", flares: runs.length };
  const right = real.followed / real.times;
  let reliable = right >= minRight && real.caught / runs.length >= minCaught;
  if (reliable) {
    // The same signs on mismatched calendars. Sliding keeps runs of good and bad days in one piece.
    let slides = 0;
    let asGood = 0;
    for (let slide = minSlide; slide <= signs.length - minSlide; slide++) {
      const other = score(signs, days, runs, slide);
      slides++;
      if (other.times > 0 && other.followed / other.times >= right) asGood++;
    }
    reliable = (asGood + 1) / (slides + 1) <= maxLuck;
  }
  const last = signs.length - 1;
  const now = reliable && signs[last] && !days[last]?.harder && !flareDays(runs, signs.length)[last] && !runs.some((r) => r.ongoing);
  return { status: "tested", reliable, flares: runs.length, ...real, now };
}

export function findFlares({ metrics, checkIns, vitals, unclearFields = [] }: FlareInput): FlareResult {
  const dates = checkIns.map((c) => c.date).sort();
  const end = dates.at(-1);
  if (!end) return { status: "collecting", days: 0 };
  const start = addDays(end, -(FLARE_RULES.windowDays - 1));
  const calendar: string[] = [];
  for (let date = dates.find((d) => d >= start)!; date <= end; date = addDays(date, 1)) calendar.push(date);
  const compared = compareDays(checkIns, new Set(unclearFields), calendar);
  const usable = compared.filter((d) => d && (d.shift !== null || d.marked)).length;
  const runs = groupDays(compared);
  if (!usable) return { status: "collecting", days: compared.filter(Boolean).length };

  const trained = new Set(metrics.filter((m) => trainingMinutes(m) > 0).map((m) => m.date));
  const flares = runs.map(({ from, to, ongoing }): Flare => {
    const days = compared.slice(from, to + 1);
    const total = new Map<string, number>();
    for (const day of days) for (const [field, by] of day?.raised ?? []) total.set(field, (total.get(field) ?? 0) + by);
    return {
      start: calendar[from],
      end: calendar[to],
      days: to - from + 1,
      ongoing,
      marked: days.some((d) => d?.marked),
      fields: [...total].sort((a, b) => b[1] - a[1]).map(([field]) => field),
      trainedDays: calendar.slice(from, to + 1).filter((date) => trained.has(date)).length,
    };
  });

  const negative = (values: Array<number | null>) => values.map((v) => (v === null ? null : -v));
  const signs = signDays(
    [
      compared.map((d) => d?.spreads ?? null),
      negative(readingSpreads(vitals, (v) => v.hrv, calendar)),
      readingSpreads(vitals, (v) => v.restingHeartRate, calendar),
    ],
    calendar.length,
  );
  const earlySigns = testEarlySigns(signs, compared, runs);
  return {
    status: "ready",
    days: compared.filter(Boolean).length,
    flares: flares.reverse(),
    usualLength: median(flares.filter((f) => !f.ongoing).map((f) => f.days)),
    earlySigns: { ...earlySigns, text: earlySignsText(earlySigns) },
  };
}
