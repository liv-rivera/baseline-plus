import { describe, expect, it } from "vitest";
import { pickHrv } from "./promptHistory";

const days = (n: number, value: number) => Array.from({ length: n }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, value }));

describe("pickHrv", () => {
  it("uses one kind of HRV for the whole window, whichever has more days", () => {
    expect(pickHrv(days(3, 40), days(10, 70))).toEqual(days(10, 70));
    expect(pickHrv(days(10, 40), days(3, 70))).toEqual(days(10, 40));
  });

  it("keeps Apple Health's SDNN on a tie, and works with only one kind", () => {
    expect(pickHrv(days(5, 40), days(5, 70))).toEqual(days(5, 40));
    expect(pickHrv([], days(2, 70))).toEqual(days(2, 70));
    expect(pickHrv([], [])).toEqual([]);
  });
});
