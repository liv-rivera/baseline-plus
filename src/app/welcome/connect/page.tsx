import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { Service } from "@/app/home/settings/connections/ConnectedDevices";
import { CONNECT_PROBLEMS } from "@/app/home/settings/connections/messages";
import { readConnectionViews } from "@/app/home/settings/connections/views";
import settings from "@/app/home/settings/settings.module.css";
import { getRequestSession } from "@/lib/auth-session";
import { isOwnerEmail } from "@/lib/betaInvites";
import { ouraConfigured } from "@/lib/deviceSync/oura";
import { canStoreSecrets } from "@/lib/deviceSync/secrets";
import styles from "../welcome.module.css";

export const metadata: Metadata = { title: "Connect your devices · Baseline+" };
export const runtime = "nodejs";

/** The last step for a new account. The answers are already saved, so leaving for Oura loses nothing. */
export default async function ConnectStep({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; problem?: string }>;
}) {
  const session = await getRequestSession(await headers());
  if (!session) redirect("/log-in");
  const { connected, problem } = await searchParams;
  const { id, email, emailVerified } = session.user;
  const { oura, garmin } = await readConnectionViews(id);
  // Garmin's terms only allow a personal key in a tool its owner runs.
  const siteOwner = emailVerified && isOwnerEmail(email);
  return (
    <div className={styles.page}>
      <p className={styles.brand}>
        <BrandMark className={styles.mark} />
        Baseline+
      </p>
      <main className={styles.main}>
        <div className={styles.form}>
          <header className={styles.header}>
            <p className="eyebrow">Step 4 of 4</p>
            <h1>Connect your devices</h1>
            <p className={styles.intro}>
              Bring in your sleep, activity and heart readings, so you can see them next to how you feel. Connect any you
              use, or do it later in Settings.
            </p>
          </header>

          {problem && Object.hasOwn(CONNECT_PROBLEMS, problem) && (
            <p role="alert" className={styles.problem}>{CONNECT_PROBLEMS[problem]}</p>
          )}

          <div className={styles.devices}>
            {(oura || (ouraConfigured() && canStoreSecrets())) && (
              <Service
                owner={id}
                provider="oura"
                connection={oura}
                brings="Syncs by itself: sleep, steps, active calories, breathing sessions, HRV and resting heart rate. You need an active Oura Membership."
                firstSync={connected === "oura" && oura !== null}
                path="/welcome/connect"
              >
                <div>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route that redirects to Oura, not a page */}
                  <a className="button" href="/api/connections/oura/start?from=setup">{oura ? "Connect again" : "Connect Oura"}</a>
                </div>
              </Service>
            )}
            <section aria-labelledby="apple-health">
              <h2 id="apple-health" className={styles.device}>Apple Health</h2>
              <p>Syncs by itself in the Baseline+ iPhone app. On the website, you can import an export from your iPhone.</p>
            </section>
            <section aria-labelledby="garmin-setup">
              <h2 id="garmin-setup" className={styles.device}>Garmin</h2>
              <p>
                {garmin ? (
                  "Connected."
                ) : siteOwner ? (
                  <>Connect it with your key in <Link className="text-link" href="/home/settings/connections">Connected devices</Link>.</>
                ) : (
                  "Automatic sync isn't available yet. You can import your Garmin export file."
                )}
              </p>
            </section>
            <section aria-labelledby="strava">
              <h2 id="strava" className={styles.device}>Strava and spreadsheets</h2>
              <p>Import a Strava export or a CSV file.</p>
            </section>
          </div>

          <div className={styles.actions}>
            <Link className="button-secondary" href="/home/import">Import a file</Link>
            <Link className="button" href="/home">Go to dashboard</Link>
          </div>
          <p className={settings.hint}>You can disconnect a service at any time in Settings &gt; Connected devices.</p>
        </div>
      </main>
    </div>
  );
}
