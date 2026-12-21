import { OUT_OF_TEN } from "./checkInValues";
import { median } from "./dashboardStats";
import { scoresOf, trainingMinutes } from "./symptomInsights";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";

// What symptoms do in the days after training. Pure functions, no advice: they describe what
// was recorded and never suggest an amount.
//
// The rules:
// - Look at the training day and the three after it. In ME/CFS symptoms typically worsen 12 to
//   48 hours after activity (NICE NG206), so the next day alone misses a lot.
// - Measure each day against the person's own average over the three days before it.
// - Compare a bigger training day only with lighter days that started out similar. People train
//   more on good days and symptoms then drift back up, which would look like training did it.
// - Say something only about a clear rise. A drop after training is just as likely to be the
//   good day that made training possible.
// - Soreness is left out of the "did symptoms go up" count: 48 to 72 hours of it is normal.

export const RESPONSE_RULES = {
  windowDays: 90,
  beforeDays: 3,
  minBefore: 2,
  /** Days shown after the training day itself. */
  afterDays: 3,
  /** Bigger days needed, each with at least minMatches similar lighter days. */
  minPairs: 6,
  minMatches: 2,
  /** How close two starting levels must be to count as similar, in points. */
  similar: 0.5,
  minGap: 0.5,
  minT: 4,
  /** Average rise across all symptoms, in points, that counts as "went up" for one session. */
  sessionRise: 0.75,
  minSessions: 4,
} as const;

export const EFFORT_FIELD = { label: "Session effort", unit: OUT_OF_TEN } as const;
const FLARE_LABELS = ["flare today", "crash today", "migraine attack"];

type Input = { metrics: DailyMetrics[]; checkIns: DatedCheckIn[] };

export const addDays = (date: string, offset: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** The yes/no answers that mean a flare, crash or attack, when the answer was yes. */
export const flaresOf = ({ checkIn }: DatedCheckIn) =>
  (checkIn.symptoms ?? []).filter((s) => s.kind === "yes_no" && s.value && FLARE_LABELS.includes(s.label.toLowerCase())).map((s) => s.label);

const effortOf = ({ checkIn }: DatedCheckIn) => {
  const answer = checkIn.symptoms?.find((s) => s.kind === "number" && s.unit === EFFORT_FIELD.unit && s.label === EFFORT_FIELD.label);
  return typeof answer?.value === "number" && answer.value <= 10 ? answer.value : null;
};

type Size = {
  /** "effort" is minutes x effort, used once most training days have an effort answer. */
  basis: "minutes" | "effort";
  /** Each recorded day's size. 0 is a day without training. Days that can't be sized are left out. */
  sizes: Map<string, number>;
  /** The middle training day. Bigger days are above it. */
  middle: number | null;
};

function sizeDays({ metrics, checkIns }: Input, start: string): Size {
  const efforts = new Map(checkIns.map((c) => [c.date, effortOf(c)]));
  const days = metrics.filter((m) => m.date >= start).map((m) => ({ date: m.date, minutes: trainingMinutes(m), effort: efforts.get(m.date) ?? null }));
  const trained = days.filter((d) => d.minutes > 0);
  const rated = trained.filter((d) => d.effort !== null);
  const basis = rated.length >= 8 && rated.length >= trained.length * 0.7 ? "effort" : "minutes";
  const sizes = new Map<string, number>();
  for (const { date, minutes, effort } of days) {
    if (basis === "minutes" || minutes === 0) sizes.set(date, minutes);
    else if (effort !== null) sizes.set(date, minutes * Math.max(effort, 0.5));
  }
  return { basis, sizes, middle: median([...sizes.values()].filter((v) => v > 0)) };
}

export type ResponseCurve = {
  field: string;
  /** Average points above or below the three days before, for the training day and the three after. */
  bigger: number[];
  lighter: number[];
  /** Bigger training days that had similar lighter days to compare with. */
  days: number;
  /** The clearest rise over similar lighter days, or null when nothing stands out. */
  rise: { day: number; points: number } | null;
};

export type SessionGroup = { label: string; days: number; up: number };

export type SessionOutcome = {
  date: string;
  minutes: number;
  name: string;
  effort: number | null;
  /** up: symptoms went up in the next two days. steady: they didn't. */
  result: "up" | "steady";
  /** The symptoms that rose by a point or more, highest first. */
  fields: string[];
  /** Days until symptoms were back near where they started. Null when steady, or not back yet. */
  settledAfter: number | null;
};

export type TrainingResponse = {
  basis: Size["basis"];
  middle: number | null;
  curves: ResponseCurve[];
  groups: SessionGroup[];
  sessions: SessionOutcome[];
};

/** Energy counts the other way round: 1 is the bad end. */
const badness = (field: string, score: number) => (field === "Energy" ? 6 - score : score);

export function trainingResponse({ metrics, checkIns }: Input): TrainingResponse {
  const end = checkIns.reduce((newest, c) => (c.date > newest ? c.date : newest), "");
  const nothing: TrainingResponse = { basis: "minutes", middle: null, curves: [], groups: [], sessions: [] };
  if (!end) return nothing;
  const { windowDays, beforeDays, minBefore, afterDays, minPairs, minMatches, similar, minGap, minT, sessionRise, minSessions } = RESPONSE_RULES;
  const start = addDays(end, -(windowDays - 1));
  const { basis, sizes, middle } = sizeDays({ metrics, checkIns }, start);
  if (middle === null) return nothing;

  const scores = new Map(checkIns.map((c) => [c.date, scoresOf(c)]));
  const before = (date: string, value: (date: string) => number | null) => {
    const values = Array.from({ length: beforeDays }, (_, i) => value(addDays(date, -1 - i))).filter((v): v is number => v !== null);
    return values.length < minBefore ? null : mean(values);
  };

  const fields = [...new Set([...scores].filter(([date]) => date >= start).flatMap(([, s]) => [...s.keys()]))];
  const curves = fields.flatMap((field): ResponseCurve[] => {
    const at = (date: string) => scores.get(date)?.get(field) ?? null;
    const days = [...sizes].flatMap(([date, size]) => {
      const from = before(date, at);
      if (from === null) return [];
      return [{ big: size > middle, from, change: Array.from({ length: afterDays + 1 }, (_, i) => (at(addDays(date, i)) === null ? null : at(addDays(date, i))! - from)) }];
    });
    const light = days.filter((d) => !d.big);
    // For each day after training, every bigger day next to the average of its similar lighter days.
    // People skip check-ins, so a gap on one day doesn't throw away the others.
    const pairs = Array.from({ length: afterDays + 1 }, (_, i) =>
      days.flatMap((d) => {
        const change = d.change[i];
        if (!d.big || change === null) return [];
        const matches = light.filter((l) => Math.abs(l.from - d.from) <= similar).flatMap((l) => l.change[i] ?? []);
        return matches.length < minMatches ? [] : [{ big: change, light: mean(matches) }];
      }),
    );
    const fewest = Math.min(...pairs.map((p) => p.length));
    if (fewest < minPairs) return [];
    const bigger = pairs.map((p) => mean(p.map((d) => d.big)));
    const lighter = pairs.map((p) => mean(p.map((d) => d.light)));
    let rise: ResponseCurve["rise"] = null;
    for (let day = 1; day <= afterDays; day++) {
      const gaps = pairs[day].map((p) => (p.big - p.light) * (field === "Energy" ? -1 : 1));
      const gap = mean(gaps);
      const spread = Math.sqrt(gaps.reduce((sum, g) => sum + (g - gap) ** 2, 0) / (gaps.length - 1));
      // It has to be a rise from where they started too, not only less of a drop than on lighter days.
      const up = bigger[day] * (field === "Energy" ? -1 : 1);
      const clear = spread === 0 || gap / (spread / Math.sqrt(gaps.length)) >= minT;
      if (gap >= minGap && up >= minGap / 2 && clear && (!rise || gap > rise.points)) rise = { day, points: gap };
    }
    return [{ field, bigger, lighter, days: fewest, rise }];
  });
  curves.sort((a, b) => (b.rise?.points ?? 0) - (a.rise?.points ?? 0));

  // One level per day: the average of every symptom, with soreness left out.
  const levels = new Map(
    [...scores].flatMap(([date, s]) => {
      const values = [...s].filter(([field]) => field !== "Soreness").map(([field, score]) => badness(field, score));
      return values.length ? [[date, mean(values)] as const] : [];
    }),
  );
  const flared = new Set(checkIns.filter((c) => flaresOf(c).length).map((c) => c.date));
  const level = (date: string) => levels.get(date) ?? null;
  const outcomes = [...sizes].flatMap(([date, size]) => {
    const from = before(date, level);
    // If the next day was a bigger one, what follows it belongs to that day instead.
    const next = [1, 2].map((i) => addDays(date, i)).slice(0, (sizes.get(addDays(date, 1)) ?? 0) > middle ? 1 : 2);
    const after = next.map(level).filter((v): v is number => v !== null);
    if (from === null || !after.length) return [];
    // A flare that was already going when the day started isn't put down to the day.
    const newFlare = next.some((d) => flared.has(d)) && !flared.has(date) && !flared.has(addDays(date, -1));
    return [{ date, size, from, next, up: newFlare || Math.max(...after) - from >= sessionRise }];
  });

  const count = (label: string, include: (size: number) => boolean): SessionGroup => {
    const group = outcomes.filter((o) => include(o.size));
    return { label, days: group.length, up: group.filter((o) => o.up).length };
  };
  const [smaller, larger] =
    basis === "effort" ? ["Your easier sessions", "Your harder sessions"] : [`Up to ${Math.round(middle)} min`, `Over ${Math.round(middle)} min`];
  const groups = [
    count("No training", (size) => size === 0),
    count(smaller, (size) => size > 0 && size <= middle),
    count(larger, (size) => size > middle),
  ];
  const enough = groups[1].days >= minSessions && groups[2].days >= minSessions;

  const rows = new Map(metrics.map((m) => [m.date, m]));
  const efforts = new Map(checkIns.map((c) => [c.date, effortOf(c)]));
  const sessions = outcomes
    .filter((o) => o.size > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(({ date, from, next, up }): SessionOutcome => {
      const row = rows.get(date)!;
      const longest = row.activities.filter((a) => trainingMinutes({ ...row, activities: [a] }) > 0).sort((a, b) => b.durationMinutes - a.durationMinutes)[0];
      const risen = !up
        ? []
        : fields.flatMap((field) => {
            if (field === "Soreness") return [];
            const at = (d: string) => {
              const score = scores.get(d)?.get(field);
              return score === undefined ? null : badness(field, score);
            };
            const usual = before(date, at);
            const peak = Math.max(...next.map((d) => at(d) ?? 0));
            return usual !== null && peak - usual >= 1 ? [{ field, by: peak - usual }] : [];
          });
      const back = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ i, value: level(addDays(date, i)) }));
      const worst = back.filter((b) => b.i <= next.length && b.value !== null).sort((a, b) => b.value! - a.value!)[0].i;
      return {
        date,
        minutes: trainingMinutes(row),
        name: longest.name,
        effort: efforts.get(date) ?? null,
        result: up ? "up" : "steady",
        fields: risen.sort((a, b) => b.by - a.by).map((r) => r.field),
        settledAfter: up ? (back.find((b) => b.i > worst && b.value !== null && b.value - from < sessionRise / 2)?.i ?? null) : null,
      };
    });

  return { basis, middle, curves, groups: enough ? groups.filter((g) => g.days > 0) : [], sessions };
}
