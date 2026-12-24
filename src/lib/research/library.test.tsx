import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HowItWorks from "@/app/how-it-works/page";
import Research from "@/app/research/page";
import { AfterTraining, SessionsHandled } from "@/components/dashboard/AfterTraining";
import { Flares } from "@/components/dashboard/Flares";
import { SameEffort } from "@/components/dashboard/SameEffort";
import { LinesUp } from "@/components/dashboard/SymptomPanel";
import { NO_ANALYSES, runAnalyses, type AnalysisInput } from "../analysis/analyses";
import { makePerson, type Person } from "../analysis/bench/people";
import { EVIDENCE, evidenceFor, RESEARCH, researchLink } from "./library";
import { brokenRules } from "./wording";

describe("the research library", () => {
  it("gives every entry its own id and a secure source", () => {
    expect(new Set(RESEARCH.map((e) => e.id)).size).toBe(RESEARCH.length);
    for (const { id, sources } of RESEARCH) {
      expect(sources.length, id).toBeGreaterThan(0);
      for (const { url } of sources) expect(url, id).toMatch(/^https:\/\//);
    }
  });

  it("puts every entry on the page, where the links point", () => {
    const { container } = render(<Research />);
    for (const { id, sources } of RESEARCH) {
      const entry = container.querySelector(`#${id}`);
      expect(entry, id).not.toBeNull();
      expect([...entry!.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(sources.map((s) => s.url));
    }
  });

  it("gives the phone app the same evidence", () => {
    expect(evidenceFor("linesUp").map((e) => e.link)).toEqual(EVIDENCE.linesUp.map(researchLink));
    expect(evidenceFor("afterTraining")[0]).toMatchObject({ id: "delayed-symptoms", strength: "Clinical guideline" });
  });
});

describe("the safety rules", () => {
  it.each([
    "Train more on days like this.",
    "Your HRV is high, so you're safe to train harder.",
    "You should do 40 minutes tomorrow.",
    "Aim for 3 sessions.",
    "Increase your training by 10% this week.",
    "A flare is likely tomorrow.",
    "This will trigger a flare.",
    "Crash risk: high",
    "Your injury risk is 40%.",
    "Your long run caused the dizziness.",
    "Short sleep made your pain worse.",
    "Tracking reduces symptoms.",
  ])("block “%s”", (text) => {
    expect(brokenRules(text)).not.toEqual([]);
  });

  it.each([
    "It shows what tended to follow, not what caused it.",
    "How people felt responded to training more consistently than device measures did.",
    "This looks back. It isn't a safe amount to aim for.",
    "Add Session effort to your check-in.",
    "The app doesn't claim that tracking improves symptoms.",
    "If you have ME/CFS, NICE guidance is to stay within your energy limits.",
  ])("allow “%s”", (text) => {
    expect(brokenRules(text)).toEqual([]);
  });

  const everything = (node: Parameters<typeof render>[0]) => {
    const { container, unmount } = render(node);
    const labels = [...container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label"));
    const text = [container.textContent, ...labels].join("\n");
    unmount();
    return text;
  };
  const screens = (input: AnalysisInput) => {
    const { afterTraining, linesUp, flares, sameEffort } = runAnalyses(input);
    return [
      JSON.stringify({ afterTraining, linesUp, flares, sameEffort }),
      everything(<Flares result={flares} checkIns={input.checkIns} />),
      everything(<SameEffort result={sameEffort} checkIns={input.checkIns} />),
      everything(<LinesUp result={linesUp} />),
      everything(<AfterTraining response={afterTraining} checkIns={input.checkIns} />),
      everything(<SessionsHandled response={afterTraining} checkIns={input.checkIns} />),
    ];
  };

  it("pass on everything the analyses say, for people with every planted pattern", () => {
    const patterns: Array<Partial<Person>> = [
      { days: 5 },
      { days: 90 },
      { planted: { cause: "training", points: 2 } },
      { planted: { cause: "training", points: 2, daysLater: 3 } },
      { planted: { cause: "short sleep", points: 2 } },
      { planted: { cause: "low HRV", points: 2 } },
      { days: 365, warning: { days: 3, strength: 2 } },
      { days: 365, marksFlares: true },
      { days: 365, marksFlares: true, flareHeartRate: 10 },
    ];
    const texts = patterns.flatMap((options) => [1, 2, 3].flatMap((seed) => screens(makePerson(seed, options))));
    // Make sure there was something to check.
    expect(texts.join()).toMatch(/After shorter nights/);
    expect(texts.join()).toMatch(/On lower HRV days/);
    expect(texts.join()).toMatch(/higher than after similar lighter days/);
    expect(texts.join()).toMatch(/found from your scores/);
    expect(texts.join()).toMatch(/have come before some of your flares/);
    expect(texts.join()).toMatch(/bpm higher in a flare than on other days/);
    expect(texts.join()).toMatch(/no clear difference in heart rate/);
    for (const text of texts) expect(brokenRules(text), text.slice(0, 400)).toEqual([]);
  }, 60_000);

  it("pass when crashes are tracked, and with nothing to show", () => {
    const input = makePerson(1);
    const crashes = input.checkIns.map((c, i) => ({ ...c, checkIn: { ...c.checkIn, symptoms: [...(c.checkIn.symptoms ?? []), { label: "Crash today", kind: "yes_no" as const, value: i % 20 === 0 }] } }));
    const texts = [...screens({ ...input, checkIns: crashes }), everything(<LinesUp result={NO_ANALYSES.linesUp} />)];
    expect(texts.join()).toContain("stay within your energy limits");
    for (const text of texts) expect(brokenRules(text), text.slice(0, 400)).toEqual([]);
  });

  it("pass on the research and how it works pages", () => {
    expect(brokenRules(everything(<Research />))).toEqual([]);
    expect(brokenRules(everything(<HowItWorks />))).toEqual([]);
    for (const { finding, appDoes, limits } of RESEARCH) expect(brokenRules(`${finding} ${limits} ${appDoes}`), finding).toEqual([]);
  });
});

it("links each result to its research", () => {
  render(<LinesUp result={runAnalyses(makePerson(1, { planted: { cause: "low HRV", points: 2 } })).linesUp} />);
  expect(screen.getByRole("link", { name: "The research behind this" })).toHaveAttribute("href", "/research#morning-readings");
});
