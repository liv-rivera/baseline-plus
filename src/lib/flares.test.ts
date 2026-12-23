import { describe, expect, it } from "vitest";
import type { CheckInSymptom, DatedCheckIn } from "@/types/metrics";
import { earlySignsText, findFlares, type FlareInput } from "./flares";
import { brokenRules } from "./research/wording";
import { addDays } from "./trainingResponse";

const START = "2026-01-01";
type Scores = { dizzy: number; pain: number; energy?: number; extra?: CheckInSymptom[] };
const day = (i: number, { dizzy, pain, energy = 4, extra = [] }: Scores): DatedCheckIn => ({
  date: addDays(START, i),
  checkIn: { energy, soreness: null, symptoms: [{ label: "Dizziness", kind: "score", value: dizzy }, { label: "Pain", kind: "score", value: pain }, ...extra] },
});
/** Ordinary days that go 2, 2, 1, with harder days where asked. */
const diary = (length: number, harder: Record<number, Scores | null>) =>
  Array.from({ length }, (_, i) => (i in harder ? harder[i] : { dizzy: i % 3 ? 2 : 1, pain: 2 })).flatMap((s, i) => (s ? [day(i, s)] : []));
const run = (checkIns: DatedCheckIn[], rest: Partial<FlareInput> = {}) => {
  const result = findFlares({ metrics: [], checkIns, vitals: [], ...rest });
  if (result.status !== "ready") throw new Error("still collecting");
  return result;
};
const bad: Scores = { dizzy: 4, pain: 4, energy: 2 };
const flareAnswer = (value: boolean): CheckInSymptom[] => [{ label: "Flare today", kind: "yes_no", value }];

describe("finding flares", () => {
  it("finds a run of days clearly worse than usual, and when it ended", () => {
    const { flares } = run(diary(40, { 20: bad, 21: bad, 22: { ...bad, dizzy: 5 }, 23: bad }));
    expect(flares).toEqual([{ start: addDays(START, 20), end: addDays(START, 23), days: 4, ongoing: false, marked: false, fields: ["Dizziness", "Energy", "Pain"], trainedDays: 0 }]);
  });

  it("doesn't call one or two hard days a flare", () => {
    expect(run(diary(40, { 20: bad, 21: bad, 30: bad })).flares).toEqual([]);
  });

  it("carries on through one easier day and a missed check-in", () => {
    const { flares } = run(diary(40, { 20: bad, 21: bad, 22: null, 24: bad, 25: bad }));
    expect(flares).toMatchObject([{ start: addDays(START, 20), days: 6 }]);
  });

  it("is ongoing until two easier check-ins", () => {
    const harder = { 26: bad, 27: bad, 28: bad };
    expect(run(diary(29, harder)).flares[0].ongoing).toBe(true);
    expect(run(diary(30, harder)).flares[0].ongoing).toBe(true);
    expect(run(diary(31, harder)).flares[0].ongoing).toBe(false);
  });

  it("goes by the person's own answer first", () => {
    const yes = run(diary(5, { 3: { dizzy: 2, pain: 2, extra: flareAnswer(true) } })).flares;
    expect(yes).toMatchObject([{ start: addDays(START, 3), days: 1, marked: true }]);
    const no = { ...bad, extra: flareAnswer(false) };
    expect(run(diary(40, { 20: no, 21: no, 22: no, 23: no })).flares).toEqual([]);
  });

  it("needs two symptoms to agree, and ignores soreness", () => {
    const onlyPain = { dizzy: 2, pain: 5 };
    expect(run(diary(40, { 20: onlyPain, 21: onlyPain, 22: onlyPain })).flares).toEqual([]);
    const sore = diary(40, {}).map((c, i) => ({ ...c, checkIn: { ...c.checkIn, soreness: i > 19 && i < 24 ? 5 : 1 } }));
    expect(run(sore).flares).toEqual([]);
  });

  it("leaves out scores that could run either way", () => {
    const good = (value: number): CheckInSymptom[] => [{ label: "Confidence", kind: "score", value }];
    const checkIns = diary(40, {}).map((c, i) => ({ ...c, checkIn: { ...c.checkIn, symptoms: [...c.checkIn.symptoms!.slice(0, 1), ...good(i > 19 && i < 25 ? 5 : 1)] } }));
    const raised = checkIns.map((c, i) => (i > 19 && i < 25 ? { ...c, checkIn: { ...c.checkIn, symptoms: [{ label: "Dizziness", kind: "score" as const, value: 3 }, ...good(5)] } } : c));
    expect(run(raised).flares).toHaveLength(1);
    expect(run(raised, { unclearFields: ["Confidence"] }).flares).toEqual([]);
  });

  it("waits until there's something to compare with", () => {
    expect(findFlares({ metrics: [], checkIns: diary(8, { 5: bad, 6: bad, 7: bad }), vitals: [] })).toEqual({ status: "collecting", days: 8 });
    expect(findFlares({ metrics: [], checkIns: [], vitals: [] })).toEqual({ status: "collecting", days: 0 });
  });
});

describe("early signs", () => {
  // A flare every 24 days, with heart readings moving for the three days before it when `warned`.
  const LENGTH = 300;
  const starts = Array.from({ length: 11 }, (_, i) => 40 + i * 24 + (i % 3) * 2);
  const harder = Object.fromEntries(starts.flatMap((s) => [0, 1, 2, 3].map((i) => [s + i, bad])));
  const year = (before: (i: number) => boolean, length = LENGTH) => {
    const vitals = Array.from({ length }, (_, i) => ({ date: addDays(START, i), hrv: (before(i) ? 25 : 45) + (i % 5), restingHeartRate: (before(i) ? 72 : 60) + (i % 3) }));
    return run(diary(length, harder), { vitals }).earlySigns;
  };
  const beforeFlare = (i: number) => starts.some((s) => i >= s - 3 && i < s);

  it("shows signs that held up, with how often they were wrong", () => {
    const signs = year(beforeFlare);
    expect(signs).toMatchObject({ status: "tested", reliable: true, now: false, flares: 11 });
    expect(signs.text).toContain("have come before some of your flares");
  });

  it("says so when they're there now", () => {
    const signs = year(beforeFlare, starts[10]);
    expect(signs).toMatchObject({ reliable: true, now: true });
    expect(signs.text).toMatch(/look like the days before some of your past flares.*not a forecast/);
  });

  it("keeps quiet when the same readings come at other times", () => {
    const signs = year((i) => i % 17 < 3 && !beforeFlare(i));
    expect(signs).toMatchObject({ status: "tested", reliable: false, now: false });
    expect(signs.text).toContain("isn't reliable enough");
  });

  it("needs enough past flares to test", () => {
    expect(run(diary(40, { 20: bad, 21: bad, 22: bad })).earlySigns).toEqual({ status: "collecting", flares: 1, text: "Testing for early signs takes at least 5 past flares. There is 1 in your last year of check-ins." });
  });

  it("never says a flare is coming", () => {
    const tested = { status: "tested", flares: 6, caught: 3, times: 8, followed: 4 } as const;
    for (const text of [
      earlySignsText({ status: "collecting", flares: 0 }),
      earlySignsText({ status: "collecting", flares: 7 }),
      earlySignsText({ ...tested, reliable: false, now: false }),
      earlySignsText({ ...tested, followed: 0, reliable: false, now: false }),
      earlySignsText({ ...tested, reliable: true, now: false }),
      earlySignsText({ ...tested, reliable: true, now: true }),
    ])
      expect(brokenRules(text), text).toEqual([]);
  });
});
