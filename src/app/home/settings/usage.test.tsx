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
  enabled: false, since: null, accounts: 2, optedOut: 0, testers: 2, week2: { returned: 0, of: 0 }, weeks: [], features: {}, errors: [],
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

it("reminds the owner to email existing accounts before starting", () => {
  render(<BetaUsage report={report} />);
  expect(screen.getByRole("switch", { name: "Counting" })).toHaveAttribute("aria-checked", "false");
  expect(screen.getByText(/2 people already have an account/)).toBeInTheDocument();
  expect(screen.queryByText("Active testers by week")).not.toBeInTheDocument();
});

it("stays short until there is something to chart", () => {
  render(<BetaUsage report={{ ...report, enabled: true, since: "2026-12-23", weeks: [{ from: "2026-12-23", active: 0 }] }} />);
  expect(screen.getByText(/No activity yet/)).toBeInTheDocument();
  expect(screen.queryByText("Active testers by week")).not.toBeInTheDocument();
});

it("shows the overview, most used first, and errors only when there are some", () => {
  const counting: UsageReport = {
    ...report, enabled: true, since: "2026-12-10", testers: 4, week2: { returned: 2, of: 3 },
    weeks: [{ from: "2026-12-10", active: 1 }, { from: "2026-12-17", active: 3 }],
    features: { dashboard: 2, check_in: 4 },
  };
  const { rerender } = render(<BetaUsage report={counting} />);
  expect(screen.getByRole("switch", { name: "Counting" })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByText("67%")).toBeInTheDocument();
  const [weeks, features] = screen.getAllByRole("list").map((list) => [...list.children].map((item) => item.textContent));
  expect(weeks).toEqual(["1Dec 10", "3Dec 17"]);
  expect(features).toEqual(["Check-ins4", "Dashboard2"]);
  expect(screen.queryByText(/error/)).not.toBeInTheDocument();
  rerender(<BetaUsage report={{ ...counting, errors: [{ place: "/home", kind: "Error", times: 2 }] }} />);
  expect(screen.getByText("2 errors in the last 28 days")).toBeInTheDocument();
});
