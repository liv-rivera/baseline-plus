import Link from "next/link";
import { FLARE_RULES, type Flare, type FlareResult } from "@/lib/flares";
import { EVIDENCE, researchLink } from "@/lib/research/library";
import { tracksCrashes } from "@/lib/symptomStatus";
import type { DatedCheckIn } from "@/types/metrics";
import dashboard from "./Dashboard.module.css";
import styles from "./Flares.module.css";

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dayCount = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
/** Enough finished flares for "they've usually lasted" to mean something. */
const MIN_FOR_USUAL = 3;

/** Whether one is going on, the past ones, and whether anything reliably came before them. */
export function Flares({ result, checkIns, limit }: { result: FlareResult; checkIns: DatedCheckIn[]; limit?: number }) {
  if (result.status === "collecting")
    return (
      <p className={dashboard.subtle}>
        This starts once a symptom has {FLARE_RULES.minUsual} answers to compare with, or when you mark a flare in your check-in.
      </p>
    );
  const { flares, usualLength, earlySigns } = result;
  const newest = checkIns.reduce((latest, c) => (c.date > latest ? c.date : latest), "");
  const current = flares.find((f) => f.ongoing);
  const past = flares.filter((f) => !f.ongoing);
  const crashes = tracksCrashes(checkIns, newest);
  const shown = limit ? past.slice(0, limit) : past;
  return (
    <>
      <p className={styles.now}>
        {current ? (
          <>
            <strong>{current.marked ? "In a flare" : "Harder than usual"} since {shortDate(current.start)}.</strong>
            {current.fields.length > 0 && ` ${current.fields.slice(0, 3).join(", ")} changed most.`}
            {usualLength !== null && past.length >= MIN_FOR_USUAL && ` Your past flares lasted about ${dayCount(Math.round(usualLength))}.`}
          </>
        ) : (
          <strong>No flare as of {shortDate(newest)}.</strong>
        )}
      </p>
      {shown.length > 0 && (
        <ul className={styles.list} aria-label="Past flares">
          {shown.map((flare) => <Past key={flare.start} flare={flare} showTraining={!crashes} />)}
        </ul>
      )}
      <p className={earlySigns.status === "tested" && earlySigns.now ? styles.signs : styles.note}>{earlySigns.text}</p>
      <p className={styles.note}>
        A flare here is one you marked, or at least {FLARE_RULES.startDays} days close together that were clearly worse than your own usual.
        {crashes && " If you have ME/CFS, or crashes after activity, NICE guidance is to stay within your energy limits."}{" "}
        <Link href={researchLink(EVIDENCE.flares[0])}>The research behind this</Link>
      </p>
    </>
  );
}

function Past({ flare: { start, end, days, marked, fields, trainedDays }, showTraining }: { flare: Flare; showTraining: boolean }) {
  return (
    <li>
      <strong>{start === end ? shortDate(start) : `${shortDate(start)} to ${shortDate(end)}`}</strong>
      <span>
        {dayCount(days)}, {marked ? "marked by you" : "found from your scores"}
        {fields.length > 0 && `. ${fields.slice(0, 3).join(", ")} changed most`}
        {showTraining && trainedDays > 0 && `. You trained on ${trainedDays} of them`}.
      </span>
    </li>
  );
}
