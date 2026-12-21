"use client";

import Link from "next/link";
import { useMemo } from "react";
import { tracksCrashes } from "@/lib/symptomStatus";
import { EFFORT_FIELD, RESPONSE_RULES, trainingResponse, type ResponseCurve, type SessionGroup, type SessionOutcome } from "@/lib/trainingResponse";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";
import dashboard from "./Dashboard.module.css";
import styles from "./AfterTraining.module.css";

const NICE_GUIDANCE = "https://www.nice.org.uk/guidance/ng206/chapter/Recommendations";
const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const signed = (value: number) => (Math.abs(value) < 0.05 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)}`);
const DAY_NAMES = ["Training day", "Next day", "2 days on", "3 days on"];
const WHEN = ["on the day", "the next day", "2 days later", "3 days later"];

type Props = { metrics: DailyMetrics[]; checkIns: DatedCheckIn[]; demo?: boolean };

/** How each symptom moves on a bigger training day and the three days after it. */
export function AfterTraining({ metrics, checkIns, limit, demo = false }: Props & { limit?: number }) {
  const { curves, middle, basis } = useMemo(() => trainingResponse({ metrics, checkIns }), [metrics, checkIns]);
  if (!curves.length)
    return (
      <p className={dashboard.subtle}>
        {middle === null
          ? "This starts once your records include training sessions as well as check-ins."
          : `This needs at least ${RESPONSE_RULES.minPairs} bigger training days with check-ins on the days around them, plus some similar lighter days to compare with.`}
      </p>
    );
  const shown = limit ? curves.slice(0, limit) : curves;
  const sessions = basis === "effort" ? "your harder sessions (minutes × effort)" : `more than ${Math.round(middle!)} minutes`;
  return (
    <>
      <ul className={styles.key} aria-label="Chart key">
        <li><i className={styles.bigger} />After {sessions}</li>
        <li><i className={styles.lighter} />After lighter or rest days that started out similar</li>
      </ul>
      <ul className={styles.curves}>
        {shown.map((curve) => <Curve key={curve.field} curve={curve} />)}
      </ul>
      <p className={styles.note}>
        Points above or below your average for the 3 days before. It shows what tended to follow, not what caused it, and it isn&apos;t a guide to how much to do.
        {!demo && basis === "minutes" && <EffortHint checkIns={checkIns} />}
      </p>
    </>
  );
}

function EffortHint({ checkIns }: { checkIns: DatedCheckIn[] }) {
  if (checkIns.some((c) => c.checkIn.symptoms?.some((s) => s.label === EFFORT_FIELD.label))) return null;
  return (
    <>
      {" "}Minutes don&apos;t show how hard a session was. <Link href="/home/settings/check-in#check-in-fields">Add Session effort to your check-in</Link>
    </>
  );
}

const W = 260;
const H = 116;
const PAD = { left: 30, right: 12, top: 10, bottom: 20 };

function Curve({ curve }: { curve: ResponseCurve }) {
  const { field, bigger, lighter, days, rise } = curve;
  const most = Math.max(1, ...[...bigger, ...lighter].map((v) => Math.ceil(Math.abs(v) * 2) / 2));
  const x = (i: number) => PAD.left + (i / (bigger.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + ((most - v) / (2 * most)) * (H - PAD.top - PAD.bottom);
  const line = (values: number[]) => values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const label = bigger.map((v, i) => `${DAY_NAMES[i]} ${signed(v)}, against ${signed(lighter[i])} after lighter days`).join(". ");
  return (
    <li>
      <h4>{field}</h4>
      <p>
        {rise
          ? `${rise.points.toFixed(1)} ${field === "Energy" ? "lower" : "higher"} than after similar lighter days, clearest ${WHEN[rise.day]}.`
          : "No clear change for the worse after bigger days."}{" "}
        <small>{days} days</small>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${field}. ${label}.`}>
        {[most, 0, -most].map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : styles.grid} />
            <text x={PAD.left - 6} y={y(tick) + 3.5} textAnchor="end">{tick === 0 ? "0" : signed(tick)}</text>
          </g>
        ))}
        <polyline points={line(lighter)} className={styles.lighterLine} />
        <polyline points={line(bigger)} className={styles.biggerLine} />
        {bigger.map((v, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(v)} r={4} className={styles.dot} />
            <rect x={x(i) - 30} y={0} width={60} height={H} fill="transparent">
              <title>{`${DAY_NAMES[i]}: ${signed(v)} after bigger days, ${signed(lighter[i])} after lighter days`}</title>
            </rect>
            <text x={x(i)} y={H - 5} textAnchor={i === 0 ? "start" : i === bigger.length - 1 ? "end" : "middle"}>{["Day", "+1", "+2", "+3"][i]}</text>
          </g>
        ))}
      </svg>
    </li>
  );
}

/** Past sessions by size, with how often symptoms went up, then the latest ones in turn. */
export function SessionsHandled({ metrics, checkIns }: Props) {
  const { groups, sessions, basis } = useMemo(() => trainingResponse({ metrics, checkIns }), [metrics, checkIns]);
  const crashes = tracksCrashes(checkIns, checkIns.reduce((newest, c) => (c.date > newest ? c.date : newest), ""));
  if (!sessions.length)
    return <p className={dashboard.subtle}>Sessions show up here once you have check-ins from a few days before and the 2 days after them.</p>;
  return (
    <>
      <p className={styles.lead}>
        How often your symptoms went up within 2 days.{basis === "effort" && " Harder means above your middle session by minutes × effort."} Soreness isn&apos;t counted, because 2 or 3 days of it is normal.
      </p>
      {groups.length > 0 ? (
        <dl className={styles.groups}>{groups.map((group) => <Group key={group.label} group={group} />)}</dl>
      ) : (
        <p className={dashboard.subtle}>Groups by session size appear after {RESPONSE_RULES.minSessions} sessions of each.</p>
      )}
      <p className={styles.note}>
        {crashes ? (
          <>
            This looks back. It isn&apos;t a safe amount to aim for. If you have ME/CFS, or crashes after activity, <a href={NICE_GUIDANCE}>NICE guidance</a> is to stay within your energy limits.
          </>
        ) : (
          "This looks back at what you've done. It isn't a target, and a flare can start for reasons that have nothing to do with training."
        )}
      </p>
      <h3 className={styles.subheading}>Latest sessions</h3>
      <ul className={styles.sessions}>
        {sessions.slice(0, 10).map((session) => <Session key={session.date} session={session} showEffort={basis === "effort"} />)}
      </ul>
    </>
  );
}

function Group({ group: { label, days, up } }: { group: SessionGroup }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span className={styles.track} aria-hidden="true"><i style={{ width: `${(up / days) * 100}%` }} /></span>
        <span>{up} of {days} days</span>
      </dd>
    </div>
  );
}

function Session({ session, showEffort }: { session: SessionOutcome; showEffort: boolean }) {
  const { date, name, minutes, effort, result, fields, settledAfter } = session;
  const settled = settledAfter === null ? "" : ` Back to usual after ${settledAfter} days.`;
  return (
    <li>
      <span>
        {name}
        <small>{shortDate(date)} · {minutes} min{showEffort && effort !== null ? ` · effort ${effort}` : ""}</small>
      </span>
      <span className={result === "up" ? styles.up : styles.steady}>
        {result === "up" ? "Symptoms went up" : "No rise"}
        {result === "up" && (fields.length > 0 || settled) && <small>{fields.length ? `${fields.slice(0, 3).join(", ")}.` : ""}{settled}</small>}
      </span>
    </li>
  );
}
