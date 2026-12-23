import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AfterTraining } from "@/components/dashboard/AfterTraining";
import { RequestAccessForm } from "@/components/home/RequestAccessForm";
import { SixWeeks } from "@/components/home/SixWeeks";
import { PublicPage } from "@/components/site/PublicPage";
import { SitePhoto } from "@/components/site/SitePhoto";
import { runAnalyses } from "@/lib/analysis/analyses";
import { getRequestSession } from "@/lib/auth-session";
import { isBetaFullForVisitors } from "@/lib/betaSpots";
import { generateSampleMetrics, sampleVitals } from "@/lib/sampleData";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LOG_IN_PARAMS = ["join", "error", "google"] as const;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<(typeof LOG_IN_PARAMS)[number], string | string[]>>>;
}) {
  const params = await searchParams;
  // A verified link signs the person in and lands here, so send them on to their dashboard.
  if (await getRequestSession(await headers())) redirect("/home");
  // Invite links and failed email links also point here. The log-in page handles both.
  const forLogIn = LOG_IN_PARAMS.flatMap((key) => {
    const value = params[key];
    return typeof value === "string" ? [[key, value]] : [];
  });
  if (forLogIn.length) redirect(`/log-in?${new URLSearchParams(forLogIn)}`);

  const waitlist = await isBetaFullForVisitors();
  const requestLabel = waitlist ? "Join the waitlist" : "Request beta access";
  const today = new Date().toISOString().slice(0, 10);
  const metrics = generateSampleMetrics(today);
  const checkIns = metrics.flatMap(({ date, checkIn }) => (checkIn ? [{ date, checkIn }] : []));
  const { afterTraining } = runAnalyses({ metrics, checkIns, vitals: sampleVitals(metrics) });

  return (
    <PublicPage requestLabel={requestLabel}>
      <section className={styles.hero}>
        <SitePhoto photoKey="ride-together" className={styles.heroPhoto} sizes="100vw" priority />
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <h1>Your training, and what your body says back.</h1>
            <p>
              Baseline+ puts your workouts, sleep and symptoms on one timeline, so you can see what tends to follow a
              hard day instead of trying to remember.
            </p>
            <div className={styles.actions}>
              <a className={styles.heroPrimary} href="#request-access">
                {requestLabel}
              </a>
              <Link className={styles.heroSecondary} href="/demo">
                Explore the sample dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="six-weeks">
        <div className={styles.intro}>
          <h2 id="six-weeks">Six weeks of training, lined up with how each day felt.</h2>
          <p>
            Your watch knows about the ride. It doesn&apos;t know you were dizzy the next morning. Here, both are on the
            same calendar.
          </p>
        </div>
        <SixWeeks metrics={metrics} checkIns={checkIns} end={today} />
      </section>

      <section className={styles.section} aria-labelledby="day-late">
        <div className={styles.intro}>
          <h2 id="day-late">Some symptoms show up a day late.</h2>
          <p>
            A session can feel fine until tomorrow. Baseline+ compares the days after your bigger sessions with the days
            after similar lighter ones, and tells you when nothing changed, too.
          </p>
        </div>
        <div className={styles.panel}>
          <AfterTraining response={afterTraining} checkIns={checkIns} limit={3} demo />
        </div>
        <p className={styles.sample}>
          Both charts use made-up sample data. <Link href="/demo">See the whole sample dashboard</Link>
        </p>
      </section>

      <section className={styles.why} aria-labelledby="why">
        <SitePhoto photoKey="swim-freestyle" className={styles.whyPhoto} sizes="(max-width: 860px) 100vw, 50vw" />
        <div className={styles.whyText}>
          <h2 id="why">For people who train, and have symptoms to work around.</h2>
          <p>
            Most training apps expect every week to go to plan. Most symptom trackers leave the training out. Baseline+
            keeps them together and leaves the decisions to you.
          </p>
          <dl>
            <div>
              <dt>Start with the history you have</dt>
              <dd>Import from Apple Health, Garmin, Strava, Oura or a spreadsheet.</dd>
            </div>
            <div>
              <dt>Check in, then get on with your day</dt>
              <dd>Rate only the things you choose to track. Miss a day and it&apos;s just a gap.</dd>
            </div>
            <div>
              <dt>Measured against you</dt>
              <dd>Every comparison is with your own recent weeks, never with other people.</dd>
            </div>
            <div>
              <dt>Your records stay yours</dt>
              <dd>
                No ads or outside trackers. Download or delete everything whenever you like. <Link href="/security">How we handle data</Link>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="request-access" className={styles.request} aria-labelledby="request-title">
        <div className={styles.requestInner}>
          <div>
            <h2 id="request-title">Try it with your own data.</h2>
            {waitlist ? (
              <p>
                The beta is full right now. Join the waitlist, and if a spot opens for you, we&apos;ll email you a link to
                create your account. It&apos;s free during the beta.
              </p>
            ) : (
              <p>
                Baseline+ is in beta, and new accounts are by invitation. Leave your email, and if you&apos;re
                approved you&apos;ll get a link to create your account. It&apos;s free during the beta.
              </p>
            )}
            <p>
              Testing starts here on the website. We plan to open the iPhone app to testers later, so tick the box if you&apos;d
              like to try it.
            </p>
            <p>
              Just looking? <Link href="/demo">Open the sample dashboard</Link>. No account needed.
            </p>
          </div>
          <RequestAccessForm waitlist={waitlist} />
        </div>
      </section>
    </PublicPage>
  );
}
