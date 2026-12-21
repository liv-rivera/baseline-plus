import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Averages, DailyMetrics } from "@/types/metrics";

const useDailyMetricsMock = vi.fn();

vi.mock("@/lib/useDailyMetrics", () => ({
  useDailyMetrics: () => useDailyMetricsMock(),
}));
vi.mock("@/components/UserDetailsPopup", () => ({ UserDetailsPopup: () => null }));

vi.mock("@/components/dashboard/QuickCheckIn", () => ({ QuickCheckIn: () => <p>Quick check-in</p> }));

const { default: Home } = await import("./page");

const emptyAverages: Averages = { steps: 0, moveCalories: 0, restMinutes: 0, breatheMinutes: 0 };

const makeMetric = (date: string, overrides: Partial<DailyMetrics> = {}): DailyMetrics => ({
  date,
  steps: 0,
  moveCalories: 0,
  restMinutes: 0,
  breatheMinutes: 0,
  readinessScore: 0,
  activities: [],
  stepActivities: [],
  restPeriods: [],
  breathworkSessions: [],
  ...overrides,
});

describe("Home dashboard page", () => {
  it("shows a loading state", () => {
    useDailyMetricsMock.mockReturnValue({ metrics: [], averages: emptyAverages, loading: true, error: null });
    render(<Home />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading dashboard");
  });

  it("shows an error state", () => {
    useDailyMetricsMock.mockReturnValue({ metrics: [], averages: emptyAverages, loading: false, error: "Database unavailable" });
    render(<Home />);
    expect(screen.getByRole("alert")).toHaveTextContent("Try loading your records again.");
  });

  it("shows a no-data state when there are no metrics", () => {
    useDailyMetricsMock.mockReturnValue({ metrics: [], averages: emptyAverages, loading: false, error: null });
    render(<Home />);
    expect(screen.getByText("No metric records yet")).toBeInTheDocument();
    // Checking in doesn't need any imported data.
    expect(screen.getByText("Quick check-in")).toBeInTheDocument();
  });

  it.each([null, 0] as const)("renders imported readiness %s without confusing missing data with zero", (score) => {
    useDailyMetricsMock.mockReturnValue({ metrics: [makeMetric("2026-11-01", { readinessScore: score, source: "import" })],
      averages: emptyAverages, loading: false, error: null });
    render(<Home />);
    if (score === null) {
      expect(screen.queryByRole("img", { name: /readiness score/i })).toBeNull();
      expect(screen.getByText("No score recorded for this date.")).toBeVisible();
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("No readiness score today");
    } else {
      expect(screen.getByText("Score supplied in your import")).toBeVisible();
      expect(screen.getByRole("img", { name: "Readiness score: 0 out of 100" })).toBeVisible();
    }
    expect(screen.getByRole("columnheader", { name: "Vs average" })).toBeVisible();
  });

  it("renders trend and change values relative to the average and previous record", () => {
    const metrics = [
      makeMetric("2026-01-01", { steps: 1000, moveCalories: 200, restMinutes: 30, breatheMinutes: 10, readinessScore: 70 }),
      makeMetric("2026-01-02", { steps: 1200, moveCalories: 150, restMinutes: 30, breatheMinutes: 15, readinessScore: 80 }),
    ];
    const averages: Averages = { steps: 1100, moveCalories: 180, restMinutes: 30, breatheMinutes: 12 };
    useDailyMetricsMock.mockReturnValue({ metrics, averages, loading: false, error: null });

    render(<Home />);

    // Readiness leads the page as its main heading
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ready to train");
    const steps = within(screen.getByRole("row", { name: /^Steps/ }));
    // Latest record values
    expect(steps.getByText("1,200")).toBeInTheDocument();
    // Trend: latest (1200) - previous (1000) = +200
    expect(steps.getByText("+200")).toBeInTheDocument();
    // Change: latest (1200) - average (1100) = +100
    expect(steps.getByText("+100")).toBeInTheDocument();
    // Metric cards link to their detail pages
    expect(screen.getByRole("link", { name: /^Steps 1,200.*View steps details$/ })).toHaveAttribute("href", "/home/steps");
  });
});
