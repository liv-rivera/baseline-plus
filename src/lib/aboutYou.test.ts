import { describe, expect, it } from "vitest";
import { birthYearError, CONDITIONS, NO_ANSWERS, parseAboutYou } from "./aboutYou";
import { CHECK_IN_PRESETS } from "./checkInPresets";

function form(values: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) [value].flat().forEach((v) => data.append(name, v));
  return data;
}

describe("sign-up questionnaire answers", () => {
  it("offers every condition starter set, but not the everyday one", () => {
    expect(CONDITIONS.map((c) => c.id)).toEqual(CHECK_IN_PRESETS.map((p) => p.id).filter((id) => id !== "everyday"));
  });

  it("accepts a blank form, because every question is optional", () => {
    expect(parseAboutYou(form({}), 2026)).toEqual({ answers: NO_ANSWERS });
    // "Rather not say" clears the frequency.
    expect(parseAboutYou(form({ exerciseFrequency: "" }), 2026)).toEqual({ answers: NO_ANSWERS });
  });

  it("reads the answers and drops repeats", () => {
    expect(
      parseAboutYou(
        form({
          birthYear: " 1994 ",
          conditions: ["pots", "pots", "migraine"],
          otherConditions: " Raynaud's ",
          goals: "event",
          activities: ["running", "yoga"],
          exerciseFrequency: "3-4",
        }),
        2026,
      ),
    ).toEqual({
      answers: {
        birthYear: 1994,
        conditions: ["pots", "migraine"],
        otherConditions: "Raynaud's",
        goals: ["event"],
        activities: ["running", "yoga"],
        exerciseFrequency: "3-4",
      },
    });
  });

  it("refuses choices that aren't on the lists and over-long text", () => {
    expect(parseAboutYou(form({ conditions: "everyday" }), 2026)).toHaveProperty("error");
    expect(parseAboutYou(form({ goals: "nope" }), 2026)).toHaveProperty("error");
    expect(parseAboutYou(form({ exerciseFrequency: ["1-2", "3-4"] }), 2026)).toHaveProperty("error");
    expect(parseAboutYou(form({ otherConditions: "x".repeat(201) }), 2026)).toHaveProperty("error");
  });

  it("checks the birth year and that people are adults", () => {
    expect(birthYearError("", 2026)).toBeNull();
    expect(birthYearError("2008", 2026)).toBeNull();
    expect(birthYearError("2009", 2026)).toMatch(/18 and over/);
    for (const bad of ["94", "19944", "1890", "2027", "abcd"]) expect(birthYearError(bad, 2026)).toMatch(/four digits/);
  });
});
