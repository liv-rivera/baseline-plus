import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { UsageReport } from "@/lib/usageCounts";

const session = vi.fn();
const saveUsageChoice = vi.fn();
const setCounting = vi.fn();
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: () => session() }));
vi.mock("@/lib/usageCounts", () => ({
  saveUsageChoice: (...args: unknown[]) => saveUsageChoice(...args),
  setCounting: (...args: unknown[]) => setCounting(...args),
}));
import { BetaUsage } from "./BetaUsage";
import { UsageChoice } from "./UsageChoice";
import { changeCounting, changeUsageChoice } from "./usageActions";

const state = { ok: true, message: "" };
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const report: UsageReport = {
  enabled: false, since: null, accounts: 2, confirmed: 2, optedOut: 0, counted: 2, started: 0, active7: 0, active28: 0,
  weeks: [], features: {}, errors: [],
};

beforeEach(() => {
  vi.stubEnv("BASELINE_OWNER_EMAIL", "owner@example.com");
  session.mockReset().mockResolvedValue({ user: { id: "user-1", email: "tester@example.com", emailVerified: true } });
  saveUsageChoice.mockReset();
  setCounting.mockReset();
});

it("lets people change only their own counts", async () => {
  expect((await changeUsageChoice(state, form({ owner: "user-2", counts: "off" }))).ok).toBe(false);
  expect(saveUsageChoice).not.toHaveBeenCalled();
  expect((await changeUsageChoice(state, form({ owner: "user-1", counts: "off" }))).message).toContain("deleted");
  expect(saveUsageChoice).toHaveBeenCalledWith("user-1", false);
});

it("lets only the owner start counting", async () => {
  expect((await changeCounting(state, form({ op: "start" }))).ok).toBe(false);
  expect(setCounting).not.toHaveBeenCalled();
  session.mockResolvedValue({ user: { id: "owner", email: "owner@example.com", emailVerified: true } });
  expect((await changeCounting(state, form({ op: "start" }))).ok).toBe(true);
  expect(setCounting).toHaveBeenCalledWith(true);
});

it("tells people what is counted and how to stop it", () => {
  const { rerender } = render(<UsageChoice owner="user-1" on />);
  expect(screen.getByText(/never count what you enter/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Turn off and delete my counts" })).toBeInTheDocument();
  rerender(<UsageChoice owner="user-1" on={false} />);
  expect(screen.getByRole("button", { name: "Turn on" })).toBeInTheDocument();
});

it("reminds the owner to email existing accounts before starting, then shows totals", () => {
  const { rerender } = render(<BetaUsage report={report} />);
  expect(screen.getByText(/2 people besides you already have an account/)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Coming back" })).not.toBeInTheDocument();
  rerender(
    <BetaUsage
      report={{ ...report, enabled: true, since: "2026-12-24", weeks: [{ week: 1, returned: 1, of: 2 }, { week: 2, returned: 0, of: 0 }] }}
    />,
  );
  expect(screen.getByRole("heading", { name: "Counting since Dec 24, 2026" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: "Active in week 1 1 of 2" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: "Active in week 2 Too early" })).toBeInTheDocument();
});
