import { expect, it } from "vitest";
import { localToday } from "./localDate";

it("uses the local calendar date, not the UTC one", () => {
  expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  expect(localToday(new Date(2026, 0, 5, 0, 5))).toBe("2026-01-05");
});
