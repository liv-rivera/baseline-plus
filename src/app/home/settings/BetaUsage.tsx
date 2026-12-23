"use client";
import { type FormEvent, startTransition, useActionState } from "react";
import type { UsageReport } from "@/lib/usageCounts";
import { USAGE_FEATURES, type UsageFeature } from "@/lib/usageFeatures";
import { changeCounting, type UsageState } from "./usageActions";
import styles from "./betaUsage.module.css";

const initial: UsageState = { ok: true, message: "" };
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

export function BetaUsage({ report }: { report: UsageReport }) {
  const [state, act, pending] = useActionState(changeCounting, initial);
  const { enabled, since, accounts, testers, optedOut, week2, weeks, errors } = report;
  const active = weeks.at(-1)?.active ?? 0;
  const busiest = Math.max(1, ...weeks.map((week) => week.active));
  const features = (Object.keys(USAGE_FEATURES) as UsageFeature[])
    .map((feature) => ({ feature, people: report.features[feature] ?? 0 }))
    .filter(({ people }) => people > 0)
    .sort((a, b) => b.people - a.people);
  const errorTotal = errors.reduce((sum, error) => sum + error.times, 0);

  function toggle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enabled && !window.confirm("Stop counting? If you start again later, week 2 is measured from that day.")) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  }

  return (
    <section className={styles.card} aria-labelledby="beta-usage">
      <header className={styles.header}>
        <div>
          <h2 id="beta-usage">Beta usage</h2>
          <p>{enabled && since ? `Totals since ${day(since)}` : "Nothing is being counted"}</p>
        </div>
        <form onSubmit={toggle}>
          <input type="hidden" name="op" value={enabled ? "stop" : "start"} />
          <button className={styles.switch} role="switch" aria-checked={enabled} aria-label="Counting" disabled={pending}>
            <span aria-hidden="true" />
          </button>
        </form>
      </header>

      {!enabled && accounts > 0 && (
        <p className={styles.note}>
          {accounts === 1 ? "1 person already has an account" : `${accounts} people already have an account`}. Email them about
          the privacy change before you turn this on.
        </p>
      )}
      {state.message && <p role="alert">{state.message}</p>}

      {since && (
        <>
          <dl className={styles.stats}>
            <div>
              <dt>Testers</dt>
              <dd>{testers}</dd>
              {optedOut > 0 && <dd className={styles.sub}>{optedOut} more opted out</dd>}
            </div>
            <div>
              <dt>Active this week</dt>
              <dd>{active}</dd>
              <dd className={styles.sub}>{testers ? `${percent(active, testers)} of testers` : "No testers yet"}</dd>
            </div>
            <div>
              <dt>Back in week 2</dt>
              <dd>{percent(week2.returned, week2.of)}</dd>
              <dd className={styles.sub}>{week2.of ? `${week2.returned} of ${week2.of}` : "Too early to tell"}</dd>
            </div>
          </dl>

          {features.length === 0 && <p className={styles.sub}>No activity yet. Charts appear once testers start using Baseline+.</p>}
          {features.length > 0 && (
            <>
              <h3 id="by-week">Active testers by week</h3>
              <ol className={styles.weeks} aria-labelledby="by-week">
                {weeks.map((week) => (
                  <li key={week.from}>
                    <span className={styles.value}>{week.active}</span>
                    <span className={styles.column} style={{ height: `${(week.active / busiest) * 120}px` }} aria-hidden="true" />
                    <span className={styles.date}>{day(week.from)}</span>
                  </li>
                ))}
              </ol>

              <h3 id="most-used">Most used, last 28 days</h3>
              <ul className={styles.features} aria-labelledby="most-used">
                {features.map(({ feature, people }) => (
                  <li key={feature}>
                    <span>{USAGE_FEATURES[feature]}</span>
                    <span className={styles.track} aria-hidden="true">
                      <span style={{ width: `${testers ? (people / testers) * 100 : 0}%` }} />
                    </span>
                    <span className={styles.value}>{people}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {errorTotal > 0 && (
            <details className={styles.errors}>
              <summary>{errorTotal === 1 ? "1 error" : `${errorTotal} errors`} in the last 28 days</summary>
              <ul>
                {errors.map(({ place, kind, times }) => (
                  <li key={`${place} ${kind}`}>
                    <span>{place}</span>
                    <span>{kind}</span>
                    <span className={styles.value}>{times}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
