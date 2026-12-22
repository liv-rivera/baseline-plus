"use client";

import Link from "next/link";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { QuickCheckIn } from "@/components/dashboard/QuickCheckIn";
import { useDailyMetrics } from "@/lib/useDailyMetrics";
import styles from "./page.module.css";

export default function Home() {
  const { metrics: dailyMetrics, averages, checkIns, vitals, workouts, analyses, loading, error, refreshQuietly } = useDailyMetrics();
  const latest = dailyMetrics[dailyMetrics.length - 1];

  // A failed background refresh keeps the records already on screen.
  if (loading || !latest) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Dashboard</h1>
        {!loading && !error && (
          <div className={styles.quick}>
            <QuickCheckIn />
          </div>
        )}
        <section className={styles.dataState} role={error ? "alert" : "status"}>
          <h2>{error ? "Could not load dashboard" : loading ? "Loading dashboard" : "No metric records yet"}</h2>
          <p>
            {error
              ? "Try loading your records again."
              : loading
                ? "Loading your records."
                : "Import a file or type in a day's totals to fill your dashboard. You can check in above without any."}
          </p>
          {!loading && !error && (
            <div className={styles.actions}>
              <Link className="button" href="/home/journal">Open the journal</Link>
              <Link className="button-secondary" href="/home/import">Import data</Link>
              <Link className="text-link" href="/demo">Explore a sample dashboard</Link>
            </div>
          )}
          {error && <button className="button" onClick={() => location.reload()}>Try again</button>}
        </section>
      </div>
    );
  }

  return <Dashboard metrics={dailyMetrics} averages={averages} checkIns={checkIns} vitals={vitals} workouts={workouts} analyses={analyses} onCheckInSaved={refreshQuietly} />;
}
