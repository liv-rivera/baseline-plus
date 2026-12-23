import { describe, expect, it } from "vitest";
import { CHECK_IN_PRESETS, findPreset, missingPresetFields } from "./checkInPresets";
import { BANNED_PROMPT_WORDS, leadSentence, questionFor } from "./checkInPrompts";
import { fieldDraftError, PROMPT_METRICS } from "./checkInValues";

describe("check-in presets", () => {
  it("only contains fields that pass the same rules as hand-made ones", () => {
    for (const preset of CHECK_IN_PRESETS) {
      for (const field of preset.fields) expect(fieldDraftError(field), field.label).toBeNull();
      const labels = preset.fields.map((field) => field.label.toLowerCase());
      expect(new Set(labels).size).toBe(labels.length);
      // Energy, Soreness and Notes come with every account, so a preset never repeats them.
      expect(labels.some((label) => ["energy", "soreness", "notes"].includes(label))).toBe(false);
    }
  });

  it("finds the POTS starter set by id", () => {
    expect(findPreset("pots")?.fields.map((field) => field.label)).toEqual([
      "Dizziness",
      "Brain fog",
      "Flare today",
      "Fluids",
      "Salt",
      "Compression worn",
      "Meds taken",
    ]);
    expect(findPreset("missing")).toBeUndefined();
  });

  it("measures salt with four faces, each with an approximate amount", () => {
    expect(findPreset("pots")?.fields.find((field) => field.label === "Salt")).toEqual({
      label: "Salt",
      kind: "faces",
      scoreLabels: ["About 10 mg to 1 g", "About 1 to 3 g", "About 3 to 6 g", "About 6 to 10 g"],
    });
  });

  it("has a unique id and a name and description for every set", () => {
    const ids = CHECK_IN_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      "pots",
      "me-cfs",
      "hypermobility",
      "fibromyalgia",
      "migraine",
      "arthritis",
      "gut",
      "ms",
      "mast-cell",
      "thyroid",
      "asthma",
      "type-1-diabetes",
      "type-2-diabetes",
      "cycle",
      "session-effort",
      "everyday",
    ]);
    for (const preset of CHECK_IN_PRESETS) {
      expect(preset.name.trim(), preset.id).not.toBe("");
      expect(preset.description.trim(), preset.id).not.toBe("");
    }
  });

  it("uses the same type, unit and links for a field name that appears in more than one set", () => {
    const seen = new Map<string, string>();
    for (const preset of CHECK_IN_PRESETS) {
      for (const field of preset.fields) {
        const key = field.label.toLowerCase();
        const shape = JSON.stringify([field.kind, field.unit ?? null, field.scoreLabels ?? null, field.promptMetrics ?? []]);
        if (seen.has(key)) expect(shape, `${field.label} in ${preset.id}`).toBe(seen.get(key));
        else seen.set(key, shape);
      }
    }
  });

  it("only links score fields to metrics, and every question they lead to stays neutral", () => {
    for (const preset of CHECK_IN_PRESETS) {
      for (const field of preset.fields) {
        if (!field.promptMetrics?.length) continue;
        expect(field.kind, `${field.label} in ${preset.id}`).toBe("score");
        for (const metric of field.promptMetrics) {
          expect(PROMPT_METRICS).toContain(metric);
          for (const direction of ["below", "above"] as const) {
            const text = `${leadSentence(metric, direction, 50, 40, 60)} ${questionFor(metric, direction, { label: field.label, systemKey: null })}`;
            for (const word of BANNED_PROMPT_WORDS)
              expect(new RegExp(`\\b${word}`, "i").test(text), `${text} contains ${word}`).toBe(false);
          }
        }
      }
    }
  });

  it("never names a condition or gives advice in a field name", () => {
    for (const preset of CHECK_IN_PRESETS)
      for (const field of preset.fields)
        for (const word of BANNED_PROMPT_WORDS)
          expect(new RegExp(`\\b${word}`, "i").test(field.label), `${field.label} contains ${word}`).toBe(false);
  });

  it("shares fields between the two diabetes sets, so adding both never asks twice", () => {
    const typeOne = findPreset("type-1-diabetes")!;
    const typeTwo = findPreset("type-2-diabetes")!;
    expect(missingPresetFields(typeTwo, typeOne.fields.map((field) => field.label)).map((field) => field.label)).toEqual([
      "Thirst",
      "Numbness or tingling",
      "Feet checked",
      "Meds taken",
    ]);
  });

  it("lists only the fields an owner doesn't have yet", () => {
    const fibro = findPreset("fibromyalgia")!;
    expect(missingPresetFields(fibro, ["Energy", "brain fog", " Flare today "]).map((field) => field.label)).toEqual([
      "Widespread pain",
      "Stiffness",
      "Restful sleep",
      "Meds taken",
    ]);
    expect(missingPresetFields(fibro, fibro.fields.map((field) => field.label))).toEqual([]);
  });
});
