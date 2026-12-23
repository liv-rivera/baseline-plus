import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { AppShell } from "@/components/shell/AppShell";
import { runAnalyses } from "@/lib/analysis/analyses";
import { averageMetrics, generateSampleMetrics, sampleVitals } from "@/lib/sampleData";

// Re-render daily so the six sample weeks always end today.
export const revalidate = 3600;

export const metadata: Metadata = { title: "Sample dashboard · Baseline+" };

export default function Demo() {
  const today = new Date().toISOString().slice(0, 10);
  const metrics = generateSampleMetrics(today);
  const checkIns = metrics.flatMap(({ date, checkIn }) => (checkIn ? [{ date, checkIn }] : []));
  const vitals = sampleVitals(metrics);
  return (
    <AppShell demo>
      <Dashboard metrics={metrics} averages={averageMetrics(metrics)} checkIns={checkIns} vitals={vitals} analyses={runAnalyses({ metrics, checkIns, vitals })} demo />
    </AppShell>
  );
}
