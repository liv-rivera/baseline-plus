import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getRequestSession } from "@/lib/auth-session";
import { readDay, recentCheckIns, validDay } from "@/lib/journal";
import { checkInLine } from "@/lib/dashboardStats";
import { readImportedSymptoms } from "@/lib/importedDetails";
import { listCheckInFields, readCheckIn, recentCheckInTags } from "@/lib/checkIns";
import { buildPrompts, isPromptDate } from "@/lib/checkInPrompts";
import { readPromptHistory } from "@/lib/promptHistory";
import { CheckInForm } from "./CheckInForm";
import { DayForm } from "./DayForm";
import { DayPicker } from "./DayPicker";
import { SOURCE_NAMES, type MetricSource } from "@/types/metrics";
import styles from "./journal.module.css";
export default async function Journal({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getRequestSession(await headers());
  if (!session) redirect("/log-in");
  const date = (await searchParams).date ?? "";
  const selected = validDay(date);
  const { metric, activities } = selected
    ? await readDay(session.user.id, date)
    : { metric: undefined, activities: [] };
  const recent = await recentCheckIns(session.user.id);
  const [fields, saved, tags, imported] = selected
    ? await Promise.all([
        listCheckInFields(session.user.id),
        readCheckIn(session.user.id, date),
        recentCheckInTags(session.user.id),
        readImportedSymptoms(session.user.id, date),
      ])
    : [[], null, [], []];
  // Questions only make sense while the day is fresh, so older days never get them.
  const prompts =
    selected && isPromptDate(date, new Date())
      ? buildPrompts(date, await readPromptHistory(session.user.id, date), fields)
      : [];
  const props = { date, owner: session.user.id };
  return (
    <div className={styles.page}>
      <h1>Daily journal</h1>
      <DayPicker date={selected ? date : ""} />
      {selected && (
        <>
          <h2 id="check-in">Check-in</h2>
          <p>
            Every field is optional. Leave anything you didn&apos;t notice empty.{" "}
            <Link href="/home/settings/check-in#check-in-fields">Change fields</Link>
          </p>
          {imported.length > 0 && (
            <p>
              From Apple Health:{" "}
              {imported.map((s) => (s.severity === null ? s.symptom : `${s.symptom} ${s.severity} of 5`)).join(" · ")}. Your
              own answers below come first when both have the same symptom.
            </p>
          )}
          <CheckInForm
            key={date + "check-in" + JSON.stringify(fields)}
            date={date}
            owner={session.user.id}
            fields={fields}
            answers={saved?.answers ?? {}}
            revision={saved?.revision}
            recentTags={tags}
            prompts={prompts}
          />
          <h2>Daily totals</h2>
          {metric && (
            <p>
              Original source: {SOURCE_NAMES[metric.source as MetricSource] ?? metric.source}
              {metric.manually_corrected && " · Manually corrected"}
            </p>
          )}
          {metric?.detailed ? (
            <p>
              {metric.steps} steps · {metric.calories} kcal · {metric.rest} rest
              minutes · {metric.breathe} breathwork minutes. These totals
              include individual activities.
            </p>
          ) : (
            <DayForm
              key={date + "metrics"}
              {...props}
              action="metric"
              revision={metric?.revision}
            >
              {(
                [
                  ["steps", "Steps"],
                  ["calories", "Move (kcal)"],
                  ["rest", "Rest (minutes)"],
                  ["breathe", "Breathwork (minutes)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="number"
                    name={key}
                    min="0"
                    max={
                      key === "rest" || key === "breathe" ? 1440 : 2147483647
                    }
                    defaultValue={metric?.[key] ?? ""}
                  />
                </label>
              ))}
            </DayForm>
          )}
          {activities.length > 0 && (
            <>
              <h3>Activities</h3>
              <ul className={styles.activities}>
                {activities.map((activity, i) => (
                  <li key={i}>
                    {activity.name} · {activity.minutes} min · {activity.calories} kcal
                  </li>
                ))}
              </ul>
            </>
          )}
          {metric && (
            <DayForm
              {...props}
              revision={metric.revision}
              action="delete-metric"
            />
          )}
        </>
      )}
      {recent.length > 0 && (
        <section>
          <h2>Recent check-ins</h2>
          <ul>
            {recent.map((c) => (
              <li key={c.date}>
                <Link href={`/home/journal?date=${c.date}`}>{c.date}</Link> ·{" "}
                {checkInLine(c.checkIn) ?? "Notes only"}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p>
        <a href="/api/export" download>
          Export my records (JSON)
        </a>
      </p>
    </div>
  );
}
