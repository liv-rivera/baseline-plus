"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { PROVIDER_NAMES, type SyncErrorCode, type SyncProvider } from "@/lib/deviceSync/providers";
import { changeConnection, type ConnectionState } from "./actions";
import { syncProblem } from "@/lib/deviceSync/syncProblem";
import settings from "../settings.module.css";
import styles from "./connections.module.css";

export type ConnectionView = { needsReconnect: boolean; lastSynced: string | null; error: SyncErrorCode | null };

const NOTHING: ConnectionState = { ok: true, message: "" };

export function ConnectedDevices({
  owner,
  siteOwner,
  oura,
  garmin,
  ouraReady,
  garminReady,
  justConnected,
}: {
  owner: string;
  siteOwner: boolean;
  oura: ConnectionView | null;
  garmin: ConnectionView | null;
  ouraReady: boolean;
  garminReady: boolean;
  justConnected: boolean;
}) {
  return (
    <>
      <Service owner={owner} provider="oura" connection={oura} brings="Steps, active calories, sleep, breathing sessions, HRV and resting heart rate." firstSync={justConnected && oura !== null}>
        {/* A plain link, not a Next link or a form: the approval page is on Oura's site. */}
        {ouraReady ? (
          <div className={styles.actions}>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route that redirects to Oura, not a page */}
            <a className="button" href="/api/connections/oura/start">{oura ? "Connect again" : "Connect Oura"}</a>
          </div>
        ) : (
          <p className={settings.hint}>
            {siteOwner
              ? "Not set up yet. Add the Oura app details to this site's settings first (see “Connected devices” in docs/how-it-works.md)."
              : "Not available yet. You can import an Oura export file for now."}
          </p>
        )}
      </Service>

      {/* Garmin's terms only allow a personal key in a tool its owner runs, so only the site owner sees the form. */}
      <Service owner={owner} provider="garmin" connection={garmin} brings="Steps, active calories, sleep, breathwork, overnight HRV and resting heart rate." keyForm={siteOwner && garminReady}>
        <p className={settings.hint}>
          {!siteOwner ? (
            <>Not available yet. You can <Link href="/home/import">import a Garmin export file</Link> for now.</>
          ) : garminReady ? (
            <>
              Create a key in{" "}
              <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer">Garmin Connect&apos;s settings</a>
              , then paste it here. Garmin shows it only once, and lets it last up to a year.
            </>
          ) : (
            "Not set up yet. Add DEVICE_SYNC_KEY to this site's settings first (see “Connected devices” in docs/how-it-works.md)."
          )}
        </p>
      </Service>

      <section aria-labelledby="files">
        <h2 id="files">From a file for now</h2>
        <div className={settings.row}>
          <div>
            <h3>Apple Health</h3>
            <p>Apple only lets iPhone apps read Health, so this will sync through the Baseline+ iPhone app, which isn&apos;t out yet.</p>
          </div>
        </div>
        <div className={settings.row}>
          <div>
            <h3>Strava</h3>
            <p>Strava doesn&apos;t let connected apps keep your workouts for more than seven days, so they&apos;d disappear from your history.</p>
          </div>
        </div>
        <Link className="button-secondary" href="/home/import" style={{ justifySelf: "start" }}>Import a file</Link>
      </section>

      <p className={settings.hint}>
        A sync only fills in blanks and updates its own numbers. It never changes totals from another source or days you corrected.
      </p>
    </>
  );
}

/** One service: its state, how to connect it, and syncing or disconnecting. */
export function Service({
  owner,
  provider,
  connection,
  brings,
  firstSync = false,
  keyForm = false,
  path = "/home/settings/connections",
  children,
}: {
  owner: string;
  provider: SyncProvider;
  connection: ConnectionView | null;
  brings: string;
  firstSync?: boolean;
  keyForm?: boolean;
  /** The page this is on. */
  path?: string;
  children: React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(changeConnection, NOTHING);
  const router = useRouter();
  const started = useRef(false);
  const name = PROVIDER_NAMES[provider];

  // Coming back from Oura: fetch the new days without another click, and drop
  // ?connected from the address so a reload doesn't repeat it.
  useEffect(() => {
    if (!firstSync || started.current) return;
    started.current = true;
    const form = new FormData();
    form.set("owner", owner);
    form.set("provider", provider);
    form.set("op", "sync");
    startTransition(() => submit(form));
    router.replace(path);
  }, [firstSync, owner, path, provider, router, submit]);

  const live = connection && !connection.needsReconnect;
  const status = pending
    ? connection?.lastSynced
      ? "Syncing…"
      : "Bringing in your last 90 days. This can take a minute…"
    : state.message || (connection?.error ? syncProblem(connection.error, name) : "");

  return (
    <section aria-labelledby={provider}>
      <div className={settings.planHead}>
        <h2 id={provider} className={styles.name}>{name}</h2>
        {connection && (
          <span className={live ? settings.badge : settings.badgeWarn}>{live ? "Connected" : "Needs attention"}</span>
        )}
      </div>
      <p>{brings}</p>
      {connection && <p className={settings.hint}>{connection.lastSynced ? `Last synced ${connection.lastSynced}.` : "Not synced yet."}</p>}
      {!live && children}
      {!live && keyForm && (
        <form action={submit} className={settings.nameForm}>
          <input type="hidden" name="owner" value={owner} />
          <input type="hidden" name="provider" value={provider} />
          <label>
            {name} key <input type="password" name="key" autoComplete="off" spellCheck={false} required />
          </label>
          <button name="op" value="connect" disabled={pending}>{connection ? "Connect again" : `Connect ${name}`}</button>
        </form>
      )}
      {connection && (
        <form action={submit} className={styles.actions}>
          <input type="hidden" name="owner" value={owner} />
          <input type="hidden" name="provider" value={provider} />
          {live && <button name="op" value="sync" disabled={pending}>Sync now</button>}
          <button name="op" value="disconnect" className={settings.secondary} disabled={pending}>Disconnect</button>
        </form>
      )}
      <p role="status" className={settings.status}>{status}</p>
    </section>
  );
}
