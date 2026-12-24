import Link from "next/link";
import { EVIDENCE, researchLink } from "@/lib/research/library";
import type { SameEffortGroup, SameEffortResult, SameEffortWorkout } from "@/lib/sameEffort";
import { tracksCrashes } from "@/lib/symptomStatus";
import type { DatedCheckIn } from "@/types/metrics";
import training from "./AfterTraining.module.css";
import dashboard from "./Dashboard.module.css";
import styles from "./SameEffort.module.css";

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const SHOWN = 5;

/** Workouts in a flare next to the person's own at a similar pace on other days, by heart rate. */
export function SameEffort({ result, checkIns }: { result: SameEffortResult; checkIns: DatedCheckIn[] }) {
  if (!result.groups.length)
    return (
      <p className={dashboard.subtle}>
        Nothing to compare. This looks at runs, rides, walks and swims from Apple Health that have a distance and a heart rate, if you happened to do some in a flare. It can stay empty.
      </p>
    );
  const crashes = tracksCrashes(checkIns, checkIns.reduce((newest, c) => (c.date > newest ? c.date : newest), ""));
  return (
    <>
      {result.groups.map((group) => <Group key={group.label} group={group} />)}
      <p className={training.note}>
        Each one is compared with your own of a similar pace and length within two months, outside a flare. Heat, hills and medication change heart rate too, so this shows what was different, not why.
        {crashes && " If you have ME/CFS, or crashes after activity, NICE guidance is to stay within your energy limits."}{" "}
        <Link href={researchLink(EVIDENCE.sameEffort[0])}>The research behind this</Link>
      </p>
    </>
  );
}

function Group({ group: { label, text, flares, workouts } }: { group: SameEffortGroup }) {
  return (
    <div className={styles.group}>
      <h3 className={training.subheading}>{label}</h3>
      <p className={styles.result}>{text}</p>
      <p className={styles.based}>
        Based on {workouts.length} {label.toLowerCase()} in {flares} flares.{workouts.length > SHOWN && ` The latest ${SHOWN}:`}
      </p>
      <ul className={training.sessions} aria-label={`${label} in a flare`}>
        {workouts.slice(0, SHOWN).map((workout, i) => <Workout key={`${workout.date} ${i}`} workout={workout} />)}
      </ul>
    </div>
  );
}

function Workout({ workout: { date, name, minutes, heartRate, usual, similar } }: { workout: SameEffortWorkout }) {
  return (
    <li>
      <span>
        {name}
        <small>{shortDate(date)} · {minutes} min</small>
      </span>
      <span>
        {Math.round(heartRate)} bpm
        <small>{Math.round(usual)} bpm over {similar} similar ones</small>
      </span>
    </li>
  );
}
