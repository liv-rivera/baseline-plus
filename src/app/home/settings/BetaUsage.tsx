"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { UsageReport } from "@/lib/usageCounts";
import { USAGE_FEATURES, type UsageFeature } from "@/lib/usageFeatures";
import { changeCounting, type UsageState } from "./usageActions";
import styles from "./settings.module.css";
import table from "./betaUsage.module.css";

const initial: UsageState = { ok: true, message: "" };
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export function BetaUsage({ report }: { report: UsageReport }) {
  const [state, act, pending] = useActionState(changeCounting, initial);
  const { enabled, since } = report;
  return (
    <>
      <section aria-labelledby="counting">
        <h2 id="counting">{enabled && since ? `Counting since ${day(since)}` : "Counting is off"}</h2>
        {enabled ? (
          <p>You and the demo account are never counted. Testers can turn it off for themselves in Data &amp; privacy.</p>
        ) : (
          <>
            <p>Nothing is being recorded. Start once you&apos;re happy with the <Link href="/privacy">Privacy Policy</Link>.</p>
            {report.accounts > 0 && (
              <p>
                {people(report.accounts)} besides you already {report.accounts === 1 ? "has" : "have"} an account. The policy
                promises an email before a change like this takes effect, so email them first.
              </p>
            )}
          </>
        )}
        <form action={act}>
          <input type="hidden" name="op" value={enabled ? "stop" : "start"} />
          <button className={enabled ? styles.secondary : undefined} style={{ justifySelf: "start" }} disabled={pending}>
            {pending ? "Saving…" : enabled ? "Stop counting" : "Start counting"}
          </button>
        </form>
        <p role={state.ok ? "status" : "alert"} className={styles.status}>{state.message}</p>
      </section>

      {since && (
        <>
          <section aria-labelledby="starting">
            <h2 id="starting">Getting started</h2>
            <table className={table.table}>
              <tbody>
                <tr><th scope="row">Created an account</th><td>{report.accounts}</td></tr>
                <tr><th scope="row">Confirmed their email</th><td>{report.confirmed}</td></tr>
                <tr><th scope="row">Turned counting off</th><td>{report.optedOut}</td></tr>
                <tr>
                  <th scope="row">Saved a check-in or added data</th>
                  <td>{report.started} of {report.counted}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section aria-labelledby="returning">
            <h2 id="returning">Coming back</h2>
            <table className={table.table}>
              <tbody>
                {report.weeks.map(({ week, returned, of }) => (
                  <tr key={week}>
                    <th scope="row">Active in week {week}</th>
                    <td>{of ? `${returned} of ${of}` : "Too early"}</td>
                  </tr>
                ))}
                <tr><th scope="row">Active in the last 7 days</th><td>{report.active7} of {report.counted}</td></tr>
                <tr><th scope="row">Active in the last 28 days</th><td>{report.active28} of {report.counted}</td></tr>
              </tbody>
            </table>
            <p className={styles.hint}>
              Weeks start the day after someone joins, or after counting started if that was later. A week only includes
              people for whom it&apos;s over.
            </p>
          </section>

          <section aria-labelledby="used">
            <h2 id="used">What gets used</h2>
            <p>People who did each of these in the last 28 days.</p>
            <table className={table.table}>
              <tbody>
                {(Object.keys(USAGE_FEATURES) as UsageFeature[]).map((feature) => (
                  <tr key={feature}>
                    <th scope="row">{USAGE_FEATURES[feature]}</th>
                    <td>{report.features[feature] ?? 0} of {report.counted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="errors">
            <h2 id="errors">Errors</h2>
            {report.errors.length === 0 ? (
              <p>None in the last 28 days.</p>
            ) : (
              <table className={table.table}>
                <thead>
                  <tr><th scope="col">Where</th><th scope="col">What</th><th scope="col">Last seen</th><th scope="col">Times</th></tr>
                </thead>
                <tbody>
                  {report.errors.map(({ place, kind, times, lastDay }) => (
                    <tr key={`${place} ${kind}`}>
                      <th scope="row">{place}</th><td>{kind}</td><td>{day(lastDay)}</td><td>{times}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className={styles.hint}>
              Website errors only, from everyone together. If the database itself is down, nothing can be counted. iPhone app
              crashes show up in TestFlight.
            </p>
          </section>
        </>
      )}
    </>
  );
}
