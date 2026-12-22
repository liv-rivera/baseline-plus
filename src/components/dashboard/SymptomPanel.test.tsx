import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { runAnalyses } from "@/lib/analysis/analyses";
import { averageMetrics, generateSampleMetrics } from "@/lib/sampleData";
import { Dashboard } from "./Dashboard";
import { SymptomPanel } from "./SymptomPanel";

const metrics = generateSampleMetrics("2027-02-01");
const checkIns = metrics.flatMap((m) => (m.checkIn ? [{ date: m.date, checkIn: m.checkIn }] : []));

it("shows each symptom by day and what lines up with training", () => {
  render(<SymptomPanel analyses={runAnalyses({ metrics, checkIns, vitals: [] })} checkIns={checkIns} vitals={[]} end="2027-02-01" days={42} />);
  expect(screen.getByRole("img", { name: /^Dizziness: \d+ answers in 42 days, averaging/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /^Dizziness\. Training day .* Next day \+/ })).toBeInTheDocument();
  expect(screen.getAllByText(/higher than after similar lighter days, clearest the next day/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/not what caused it/).length).toBeGreaterThan(0);
});

it("counts down to the first comparison", () => {
  const few = checkIns.slice(0, 3);
  render(<SymptomPanel analyses={runAnalyses({ metrics: [], checkIns: few, vitals: [] })} checkIns={few} vitals={[]} end={checkIns[2].date} days={14} />);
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

it("lets a flare outrank a high readiness score in the headline", () => {
  const latest = { ...metrics[metrics.length - 1], readinessScore: 85 };
  const rows = [...metrics.slice(0, -1), latest];
  const flare = { date: latest.date, checkIn: { energy: 3, soreness: null, symptoms: [{ label: "Flare today", kind: "yes_no" as const, value: true }] } };
  render(<Dashboard metrics={rows} averages={averageMetrics(rows)} checkIns={[...checkIns.filter((c) => c.date !== latest.date), flare]} demo />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Go by your symptoms");
});
