"use client";

import Link from "next/link";
import { useMemo } from "react";
import { INSIGHT_RULES, symptomInsights, symptomRows, type InsightInput, type SymptomInsight, type SymptomRow } from "@/lib/symptomInsights";
import dashboard from "./Dashboard.module.css";
import styles from "./SymptomPanel.module.css";

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const addDays = (date: string, offset: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};

/** Symptoms day by day, then where they line up with training, sleep and heart readings. */
export function SymptomPanel({ metrics, checkIns, vitals, end, days, demo = false }: InsightInput & { end: string; days: number; demo?: boolean }) {
  const result = useMemo(() => symptomInsights({ metrics, checkIns, vitals }), [metrics, checkIns, vitals]);
  const rows = useMemo(() => symptomRows(checkIns, end, days), [checkIns, end, days]);
  const alerts = useMemo(() => {
    const byDate = new Map(vitals.map((v) => [v.date, v.highHeartRateAlerts ?? 0]));
    return Array.from({ length: days }, (_, i) => byDate.get(addDays(end, i - days + 1)) ?? 0);
  }, [vitals, end, days]);
  return (
    <section className={dashboard.panel} aria-labelledby="symptoms-title">
      <h2 id="symptoms-title">Symptoms and training</h2>
      {rows.length === 0 ? (
        <p className={dashboard.subtle}>
          No scores in this range yet. {demo ? "" : "Tap an answer under “How was today?” to start."}
        </p>
      ) : (
        <>
          <div className={styles.rows}>
            {rows.map((row) => <Strip key={row.field} row={row} end={end} />)}
            {alerts.some(Boolean) && <AlertStrip alerts={alerts} end={end} />}
            <div className={styles.dates} aria-hidden="true">
              <span>{shortDate(addDays(end, -(days - 1)))}</span>
              <span>{shortDate(end)}</span>
            </div>
          </div>
          <p className={styles.key}>
            <span aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => <i key={n} className={styles[`v${n}`]} />)}
            </span>
            1 is lightest, 5 is darkest. Gaps are days without an answer.
          </p>
        </>
      )}
      <h3 className={styles.subheading}>What lines up</h3>
      <Findings result={result} />
    </section>
  );
}

function Strip({ row, end }: { row: SymptomRow; end: string }) {
  const { field, values, week, previousWeek } = row;
  const recorded = values.filter((v) => v !== null).length;
  const start = values.length - 1;
  return (
    <div className={styles.row}>
      <span className={styles.field}>{field}</span>
      <span
        className={styles.cells}
        role="img"
        aria-label={`${field}: ${recorded} ${recorded === 1 ? "answer" : "answers"} in ${values.length} days${week === null ? "" : `, averaging ${week.toFixed(1)} over the last 7 days`}`}
        style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
      >
        {values.map((value, i) => (
          <i
            key={i}
            className={value === null ? styles.none : styles[`v${value}`]}
            title={`${shortDate(addDays(end, i - start))}: ${value === null ? "not recorded" : `${field} ${value}/5`}`}
          />
        ))}
      </span>
      <span className={styles.average}>
        {week === null ? (
          "–"
        ) : (
          <>
            <strong>{week.toFixed(1)}</strong> this week{previousWeek !== null && `, was ${previousWeek.toFixed(1)}`}
          </>
        )}
      </span>
    </div>
  );
}

/** Days the Watch flagged a high heart rate while resting. Its own colour: it's a count, not a 1-to-5 score. */
function AlertStrip({ alerts, end }: { alerts: number[]; end: string }) {
  const total = alerts.reduce((sum, n) => sum + n, 0);
  const flagged = alerts.filter(Boolean).length;
  return (
    <div className={styles.row}>
      <span className={styles.field}>High heart rate alerts</span>
      <span
        className={styles.cells}
        role="img"
        aria-label={`High heart rate alerts from your watch: ${total} on ${flagged} of ${alerts.length} days`}
        style={{ gridTemplateColumns: `repeat(${alerts.length}, minmax(0, 1fr))` }}
      >
        {alerts.map((n, i) => (
          <i key={i} className={n ? styles.alert : styles.none} title={`${shortDate(addDays(end, i - alerts.length + 1))}: ${n || "no"} ${n === 1 ? "alert" : "alerts"}`} />
        ))}
      </span>
      <span className={styles.average}>
        <strong>{total}</strong> on {flagged} {flagged === 1 ? "day" : "days"}
      </span>
    </div>
  );
}

function Findings({ result }: { result: ReturnType<typeof symptomInsights> }) {
  if (result.status === "collecting")
    return (
      <p className={dashboard.subtle}>
        Comparisons start after {INSIGHT_RULES.minDays} days of check-ins. You have {result.days} so far.
      </p>
    );
  if (!result.insights.length)
    return (
      <p className={dashboard.subtle}>
        Nothing stands out across {result.days} days of check-ins. Your symptoms didn&apos;t clearly move with training, sleep, HRV or resting heart rate.
      </p>
    );
  return (
    <>
      <ul className={styles.findings}>
        {result.insights.map((insight) => (
          <Finding key={insight.factor + insight.field} insight={insight} />
        ))}
      </ul>
      <p className={styles.note}>
        From your last {INSIGHT_RULES.windowDays} days. This shows what happened together, not what caused it. A flare can change your symptoms, sleep and training all at once.{" "}
        <Link href="/how-it-works">How it works</Link>
      </p>
    </>
  );
}

function Finding({ insight }: { insight: SymptomInsight }) {
  const widest = Math.max(...insight.groups.map((g) => Math.abs(g.average)));
  const width = (value: number) => (widest ? (Math.abs(value) / widest) * 100 : 0);
  const show = (value: number) => `${value >= 0.05 ? "+" : value <= -0.05 ? "−" : ""}${Math.abs(value).toFixed(1)}`;
  return (
    <li>
      <p>{insight.text}</p>
      <dl>
        {insight.groups.map((group) => (
          <div key={group.label}>
            <dt>
              {group.label} <small>({group.days} days)</small>
            </dt>
            <dd>
              <i className={group.average < 0 ? styles.down : undefined} style={{ width: `${width(group.average)}%` }} aria-hidden="true" />
              <span>{show(group.average)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
