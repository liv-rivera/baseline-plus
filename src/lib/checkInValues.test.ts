import { describe, expect, it } from "vitest";
import { convertFluid, fieldDraftError, FLUID_RANGES, fluidRanges, matchingRange, parseCheckInAnswer, parseGoal } from "./checkInValues";

describe("parseCheckInAnswer", () => {
  const score = { kind: "score" as const, label: "Energy" };
  const yesNo = { kind: "yes_no" as const, label: "Flare today" };
  const number = { kind: "number" as const, label: "Fluids" };
  const notes = { kind: "notes" as const, label: "Notes" };

  it("treats empty input as not recorded for every type", () => {
    for (const field of [score, yesNo, number, notes])
      for (const raw of ["", "  ", null, undefined]) expect(parseCheckInAnswer(field, raw)).toBeNull();
    expect(parseCheckInAnswer(notes, { tags: [], note: " " })).toBeNull();
  });

  it("accepts 1 to 5 scores only", () => {
    expect(parseCheckInAnswer(score, "3")).toEqual({ kind: "score", score: 3 });
    expect(parseCheckInAnswer(score, 5)).toEqual({ kind: "score", score: 5 });
    for (const raw of ["0", "6", "2.5", "high"]) expect(parseCheckInAnswer(score, raw)).toHaveProperty("error");
  });

  it("accepts one of the four faces only", () => {
    const faces = { kind: "faces" as const, label: "Salt" };
    expect(parseCheckInAnswer(faces, "")).toBeNull();
    expect(parseCheckInAnswer(faces, "1")).toEqual({ kind: "faces", score: 1 });
    expect(parseCheckInAnswer(faces, 4)).toEqual({ kind: "faces", score: 4 });
    for (const raw of ["0", "5", "2.5", "😃"]) expect(parseCheckInAnswer(faces, raw)).toHaveProperty("error");
  });

  it("reads yes and no without defaulting", () => {
    expect(parseCheckInAnswer(yesNo, "yes")).toEqual({ kind: "yes_no", yesNo: true });
    expect(parseCheckInAnswer(yesNo, false)).toEqual({ kind: "yes_no", yesNo: false });
    expect(parseCheckInAnswer(yesNo, "maybe")).toHaveProperty("error");
  });

  it("keeps zero as a real number and limits decimals", () => {
    expect(parseCheckInAnswer(number, "0")).toEqual({ kind: "number", number: 0 });
    expect(parseCheckInAnswer(number, "2.25")).toEqual({ kind: "number", number: 2.25 });
    for (const raw of ["-1", "2.255", "1e3", "lots", "1000000"])
      expect(parseCheckInAnswer(number, raw)).toHaveProperty("error");
  });

  it("dedupes tags and enforces note and tag limits", () => {
    expect(parseCheckInAnswer(notes, { tags: [" heat", "heat", ""], note: "ok" })).toEqual({
      kind: "notes", tags: ["heat"], note: "ok",
    });
    expect(parseCheckInAnswer(notes, "just text")).toEqual({ kind: "notes", tags: [], note: "just text" });
    expect(parseCheckInAnswer(notes, { note: "x".repeat(241) })).toHaveProperty("error");
    expect(parseCheckInAnswer(notes, { tags: ["x".repeat(31)] })).toHaveProperty("error");
    expect(parseCheckInAnswer(notes, { tags: Array.from({ length: 21 }, (_, i) => `t${i}`) })).toHaveProperty("error");
  });
});

describe("fieldDraftError", () => {
  it("requires a name and five score descriptions", () => {
    expect(fieldDraftError({ label: "Dizziness", kind: "score" })).toBeNull();
    expect(fieldDraftError({ label: " ", kind: "score" })).toMatch(/name/);
    expect(fieldDraftError({ label: "Pain", kind: "score", scoreLabels: ["a", "b"] })).toMatch(/1 to 5/);
  });

  it("needs four descriptions for a faces field", () => {
    expect(fieldDraftError({ label: "Salt", kind: "faces" })).toBeNull();
    expect(fieldDraftError({ label: "Salt", kind: "faces", scoreLabels: ["a", "b", "c", "d"] })).toBeNull();
    expect(fieldDraftError({ label: "Salt", kind: "faces", scoreLabels: ["a", "b", "c", "d", "e"] })).toMatch(/four faces/);
    expect(fieldDraftError({ label: "Salt", kind: "faces", unit: "g" })).toMatch(/unit/);
  });

  it("keeps units and descriptions on the right field types", () => {
    expect(fieldDraftError({ label: "Fluids", kind: "number", unit: "L" })).toBeNull();
    expect(fieldDraftError({ label: "Flare", kind: "yes_no", unit: "L" })).toMatch(/unit/);
    expect(fieldDraftError({ label: "Flare", kind: "yes_no", scoreLabels: ["a", "b", "c", "d", "e"] })).toMatch(/score/);
  });
});

describe("fluid ranges", () => {
  const water = { kind: "number" as const, label: "Water", unit: "oz" };
  it("matches an exact amount to its range, with a boundary going up", () => {
    expect(["0", "31.99", "32", "40", "64", "96", "500"].map((n) => matchingRange(FLUID_RANGES.oz, n))).toEqual([1, 1, 2, 2, 3, 4, 4]);
    expect([0.5, 1, 2.5, 3].map((n) => matchingRange(FLUID_RANGES.L, n))).toEqual([1, 2, 3, 4]);
    for (const empty of ["", null, "abc", -1]) expect(matchingRange(FLUID_RANGES.oz, empty)).toBeNull();
  });
  it("only applies to number fields in litres or ounces", () => {
    expect(fluidRanges(water)).toBe(FLUID_RANGES.oz);
    expect(fluidRanges({ ...water, unit: "cups" })).toBeNull();
    expect(fluidRanges({ kind: "score", unit: null })).toBeNull();
  });
  it("always keeps the exact number over a range, and takes a range on its own", () => {
    expect(parseCheckInAnswer(water, { number: "40", range: "4" })).toEqual({ kind: "number", number: 40 });
    expect(parseCheckInAnswer(water, { number: 0, range: 3 })).toEqual({ kind: "number", number: 0 });
    expect(parseCheckInAnswer(water, { number: "", range: "2" })).toEqual({ kind: "range", range: 2 });
    expect(parseCheckInAnswer(water, { range: 2 })).toEqual({ kind: "range", range: 2 });
    expect(parseCheckInAnswer(water, { number: "", range: "" })).toBeNull();
    expect(parseCheckInAnswer(water, "40")).toEqual({ kind: "number", number: 40 });
  });
  it("refuses a bad number or range instead of guessing", () => {
    for (const raw of [{ number: "lots", range: 2 }, { number: {}, range: 2 }, { range: 0 }, { range: 5 }, { range: 1.5 }])
      expect(parseCheckInAnswer(water, raw)).toHaveProperty("error");
    expect(parseCheckInAnswer({ ...water, unit: "cups" }, { range: 2 })).toHaveProperty("error");
  });
});

describe("convertFluid", () => {
  it("converts between litres and US fluid ounces to two decimals", () => {
    expect(convertFluid(2, "L", "oz")).toBe(67.63);
    expect(convertFluid(64, "oz", "L")).toBe(1.89);
    expect(convertFluid(1.5, "L", "L")).toBe(1.5);
    // A round trip lands within a hundredth.
    expect(convertFluid(convertFluid(2.4, "L", "oz"), "oz", "L")).toBeCloseTo(2.4, 2);
  });
});

describe("a fluid amount typed before the unit was switched", () => {
  const water = (unit: string) => ({ kind: "number" as const, label: "Water", unit });

  it("is converted to the field's unit", () => {
    expect(parseCheckInAnswer(water("oz"), { number: "1.5", range: "", unit: "L" })).toEqual({ kind: "number", number: 50.72 });
    expect(parseCheckInAnswer(water("L"), { number: 40, unit: "oz" })).toEqual({ kind: "number", number: 1.18 });
  });

  it("is kept as typed when the unit matches, is missing or isn't a fluid unit", () => {
    for (const unit of ["oz", undefined, null, "", "cups"])
      expect(parseCheckInAnswer(water("oz"), { number: "40", unit })).toEqual({ kind: "number", number: 40 });
    expect(parseCheckInAnswer(water("g"), { number: "3", unit: "L" })).toEqual({ kind: "number", number: 3 });
  });

  it("leaves ranges, empty boxes and the limit alone", () => {
    expect(parseCheckInAnswer(water("oz"), { number: "", range: "2", unit: "L" })).toEqual({ kind: "range", range: 2 });
    expect(parseCheckInAnswer(water("oz"), { number: "", unit: "L" })).toBeNull();
    expect(parseCheckInAnswer(water("oz"), { number: "999999", unit: "L" })).toEqual({ kind: "number", number: 999_999.99 });
  });
});

describe("daily goals", () => {
  const water = { kind: "number" as const, unit: "oz" };
  it("reads an amount, and an empty box as no goal", () => {
    expect(parseGoal(water, "64")).toBe(64);
    expect(parseGoal(water, 64.5)).toBe(64.5);
    for (const empty of ["", null]) expect(parseGoal(water, empty)).toBeNull();
  });
  it("converts a goal typed before the unit changed", () => {
    expect(parseGoal(water, "2", "L")).toBe(67.63);
    expect(parseGoal(water, "64", "oz")).toBe(64);
  });
  it("refuses zero, a bad number, and questions that aren't fluids", () => {
    for (const raw of ["0", "-1", "lots", {}]) expect(parseGoal(water, raw)).toHaveProperty("error");
    expect(parseGoal({ kind: "number", unit: "g" }, "2")).toHaveProperty("error");
    expect(parseGoal({ kind: "score", unit: null }, "2")).toHaveProperty("error");
  });
});
