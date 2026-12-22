"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AfterTraining, SessionsHandled } from "@/components/dashboard/AfterTraining";
import dashboard from "@/components/dashboard/Dashboard.module.css";
import { LinesUp, SymptomDays } from "@/components/dashboard/SymptomPanel";
import { DashboardTabs } from "@/components/shell/DashboardTabs";
import { mergeWorkouts } from "@/lib/mergeImported";
import { useDailyMetrics } from "@/lib/useDailyMetrics";
import styles from "../page.module.css";

const DAYS = 42;

export default function Symptoms() {
  const { metrics, checkIns, vitals, workouts, loading, error } = useDailyMetrics();
  const trained = useMemo(() => mergeWorkouts(metrics, workouts), [metrics, workouts]);
  const end = checkIns.reduce((newest, c) => (c.date > newest ? c.date : newest), "");
  return (
    <div className={dashboard.dashboard}>
      <DashboardTabs />
      <h1 className={styles.title}>Symptoms</h1>
      {loading || error || !end ? (
        <section className={styles.dataState} role={error ? "alert" : "status"}>
          <h2>{error ? "Could not load your symptoms" : loading ? "Loading your symptoms" : "No check-ins yet"}</h2>
          <p>
            {error
              ? "Try loading your records again."
              : loading
                ? "Loading your records."
                : "Answer a question under “How was today?” on the dashboard and it shows up here."}
          </p>
          {error && <button className="button" onClick={() => location.reload()}>Try again</button>}
          {!loading && !error && <Link className="button" href="/home">Open the dashboard</Link>}
        </section>
      ) : (
        <>
          <section className={dashboard.panel} aria-labelledby="days-title">
            <h2 id="days-title">Day by day</h2>
            <SymptomDays checkIns={checkIns} vitals={vitals} end={end} days={DAYS} />
          </section>
          <section className={dashboard.panel} aria-labelledby="after-title">
            <h2 id="after-title">After training</h2>
            <AfterTraining metrics={trained} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="handled-title">
            <h2 id="handled-title">Sessions and what followed</h2>
            <SessionsHandled metrics={trained} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="lines-title">
            <h2 id="lines-title">What lines up</h2>
            <LinesUp metrics={trained} checkIns={checkIns} vitals={vitals} />
          </section>
        </>
      )}
    </div>
  );
}
