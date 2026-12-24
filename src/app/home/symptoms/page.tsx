"use client";

import Link from "next/link";
import { AfterTraining, SessionsHandled } from "@/components/dashboard/AfterTraining";
import dashboard from "@/components/dashboard/Dashboard.module.css";
import { LinesUp, SymptomDays } from "@/components/dashboard/SymptomPanel";
import { Flares } from "@/components/dashboard/Flares";
import { SameEffort } from "@/components/dashboard/SameEffort";
import { DashboardTabs } from "@/components/shell/DashboardTabs";
import { useDailyMetrics } from "@/lib/useDailyMetrics";
import styles from "../page.module.css";

const DAYS = 42;

export default function Symptoms() {
  const { checkIns, vitals, analyses, loading, error } = useDailyMetrics();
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
          <section className={dashboard.panel} aria-labelledby="flares-title">
            <h2 id="flares-title">Flares</h2>
            <Flares result={analyses.flares} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="same-title">
            <h2 id="same-title">Same pace, in a flare</h2>
            <SameEffort result={analyses.sameEffort} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="after-title">
            <h2 id="after-title">After training</h2>
            <AfterTraining response={analyses.afterTraining} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="handled-title">
            <h2 id="handled-title">Sessions and what followed</h2>
            <SessionsHandled response={analyses.afterTraining} checkIns={checkIns} />
          </section>
          <section className={dashboard.panel} aria-labelledby="lines-title">
            <h2 id="lines-title">What lines up</h2>
            <LinesUp result={analyses.linesUp} />
          </section>
        </>
      )}
    </div>
  );
}
