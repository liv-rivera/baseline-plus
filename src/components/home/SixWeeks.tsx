import { sportLabels, trainingDays, type Sport } from "@/lib/dashboardStats";
import { symptomRows } from "@/lib/symptomInsights";
import type { DailyMetrics, DatedCheckIn } from "@/types/metrics";
import styles from "./SixWeeks.module.css";

const DAYS = 42;
const SHOWN = ["Energy", "Dizziness", "Brain fog"];
const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Six weeks as columns: each day's training on top, its symptom scores underneath. Phones show the last three weeks. */
export function SixWeeks({ metrics, checkIns, end }: { metrics: DailyMetrics[]; checkIns: DatedCheckIn[]; end: string }) {
  const days = trainingDays(metrics, { date: end }, DAYS, checkIns);
  const rows = symptomRows(checkIns, end, DAYS).filter((row) => SHOWN.includes(row.field));
  const longest = Math.max(1, ...days.map((day) => day.sessions.reduce((sum, s) => sum + s.minutes, 0)));
  const sports = (Object.keys(sportLabels) as Sport[]).filter((sport) => days.some((day) => day.sessions.some((s) => s.sport === sport)));
  const trained = days.filter((day) => day.sessions.length).length;
  return (
    <figure className={styles.figure}>
      <div className={styles.grid}>
        <span className={styles.name}>Training</span>
        <div className={styles.bars} role="img" aria-label={`Sample training: sessions on ${trained} of ${DAYS} days, the longest ${longest} minutes.`}>
          {days.map((day) => (
            <span key={day.date} title={`${shortDate(day.date)}: ${day.sessions.map((s) => `${s.name}, ${s.minutes} min`).join("; ") || "no session"}`}>
              {day.sessions.map((session, i) => (
                <i key={i} style={{ height: `${(session.minutes / longest) * 100}%`, background: `var(--sport-${session.sport})` }} />
              ))}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div className={styles.row} key={row.field}>
            <span className={styles.name}>{row.field}</span>
            <div className={styles.cells} role="img" aria-label={`Sample ${row.field.toLowerCase()} scores, 1 to 5, on ${row.values.filter((v) => v !== null).length} of ${DAYS} days.`}>
              {row.values.map((value, i) => (
                <i key={i} data-score={value ?? undefined} title={`${shortDate(days[i].date)}: ${value === null ? "no answer" : `${row.field} ${value} of 5`}`} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <figcaption className={styles.key}>
        <ul>
          {sports.map((sport) => (
            <li key={sport}>
              <i style={{ background: `var(--sport-${sport})` }} />
              {sportLabels[sport]}
            </li>
          ))}
        </ul>
        <span className={styles.scale}>
          <span aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} data-score={n} />)}</span>
          Scores from 1 (lightest) to 5 (darkest)
        </span>
      </figcaption>
    </figure>
  );
}
