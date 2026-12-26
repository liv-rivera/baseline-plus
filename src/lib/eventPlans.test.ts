import { describe, expect, it } from "vitest";
import { LIMITS, OUTCOMES, PLAN_PARTS, SAFETY_NOTE, parseEventDetails, parseEventReview } from "./eventPlans";

const event = { name: " Lake ride ", date: "2027-05-02", startTime: "08:30", place: "", plan: { heat: " Ice\r\nShade ", rest: "  " } };

describe("event plans", () => {
  it("tidies text and leaves out empty parts", () => {
    expect(parseEventDetails(event)).toEqual({
      event: { name: "Lake ride", date: "2027-05-02", startTime: "08:30", place: "", plan: { heat: "Ice\nShade" } },
    });
  });

  it.each([
    ["no name", { name: "  " }],
    ["a long name", { name: "x".repeat(LIMITS.name + 1) }],
    ["a day that doesn't exist", { date: "2027-02-30" }],
    ["a month that doesn't exist", { date: "2027-13-01" }],
    ["a time that doesn't exist", { startTime: "24:00" }],
    ["a part it doesn't know", { plan: { pace: "faster" } }],
    ["a part that isn't text", { plan: { heat: 3 } }],
    ["a long part", { plan: { heat: "x".repeat(LIMITS.part + 1) } }],
    ["a plan that's a list", { plan: [] }],
    ["a missing place", { place: undefined }],
  ])("refuses %s", (_, change) => {
    expect(parseEventDetails({ ...event, ...change })).toHaveProperty("error");
  });

  it("takes any of the outcomes, or none", () => {
    for (const outcome of [...OUTCOMES.map(({ id }) => id), null])
      expect(parseEventReview({ outcome, nextTime: " Earlier start " })).toEqual({
        review: { outcome, nextTime: "Earlier start" },
      });
    expect(parseEventReview({ outcome: "failed", nextTime: "" })).toHaveProperty("error");
    expect(parseEventReview({ outcome: "did" })).toHaveProperty("error");
  });

  it("never gives an amount, a target or a verdict", () => {
    const words = [
      SAFETY_NOTE,
      ...PLAN_PARTS.flatMap(({ hint, example }) => [hint, example]),
      ...OUTCOMES.flatMap(({ label, reply }) => [label, reply]),
    ].join("\n");
    expect(words).not.toMatch(/\d\s?(mg|g|ml|l|oz|bpm|tablets?)\b/i);
    expect(words).not.toMatch(/\b(fail|gave up|give up|quit|push through|only)\w*/i);
  });
});
