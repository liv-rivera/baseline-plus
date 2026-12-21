import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { averageMetrics, generateSampleMetrics } from "@/lib/sampleData";
import { Dashboard } from "./Dashboard";
import { SymptomPanel } from "./SymptomPanel";

const metrics = generateSampleMetrics("2027-02-01");
const checkIns = metrics.flatMap((m) => (m.checkIn ? [{ date: m.date, checkIn: m.checkIn }] : []));

it("shows each symptom by day and what lines up with training", () => {
  render(<SymptomPanel metrics={metrics} checkIns={checkIns} vitals={[]} end="2027-02-01" days={42} />);
  expect(screen.getByRole("img", { name: /^Dizziness: \d+ answers in 42 days, averaging/ })).toBeInTheDocument();
  expect(screen.getByText(/^The day after more than \d+ minutes of training, Dizziness went up/)).toBeInTheDocument();
  expect(screen.getByText(/not what caused it/)).toBeInTheDocument();
});

it("counts down to the first comparison", () => {
  render(<SymptomPanel metrics={[]} checkIns={checkIns.slice(0, 3)} vitals={[]} end={checkIns[2].date} days={14} />);
  expect(screen.getByText(/You have 3 so far/)).toBeInTheDocument();
});

it("shows check-ins from after the last import", () => {
  const older = metrics.slice(0, 35);
  const late = [{ date: "2027-02-01", checkIn: { energy: 2, soreness: null, symptoms: [] } }];
  render(<Dashboard metrics={older} averages={averageMetrics(older)} checkIns={late} demo />);
  expect(screen.getByRole("img", { name: "Energy: 1 answer in 42 days" })).toBeInTheDocument();
  // The low-energy day is shaded on the training chart too.
  expect(screen.getByText("Low-energy check-in")).toBeInTheDocument();
});
