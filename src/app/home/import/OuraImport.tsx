"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import styles from "./page.module.css";

// Connecting Oura brings in new days by itself, so it comes before the export file. The file
// stays for older history, for people without an Oura Membership, and as the only way in on
// a site that isn't set up for Oura.

type Connection = { provider: string; needsReconnect: boolean; lastSyncedAt: string | null; problem: string | null };
type Devices = { connection: Connection | null; available: boolean };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Null when it can't be read, which leaves just the file import. */
async function readDevices(): Promise<Devices | null> {
  try {
    const response = await fetch("/api/connections");
    if (!response.ok) return null;
    const body = (await response.json()) as { connections: Connection[]; ouraAvailable: boolean };
    return { connection: body.connections.find(({ provider }) => provider === "oura") ?? null, available: body.ouraAvailable };
  } catch {
    return null;
  }
}

/** `children` is the import from an export file. */
export function OuraImport({ onImported, children }: { onImported: () => void; children: ReactNode }) {
  const [devices, setDevices] = useState<Devices | null | "loading">("loading");
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let shown = true;
    void readDevices().then((next) => {
      if (shown) setDevices(next);
    });
    return () => {
      shown = false;
    };
  }, []);

  const sync = async () => {
    setSyncing(true);
    setResult(null);
    try {
      const response = await fetch("/api/connections/oura", { method: "POST" });
      const body = (await response.json()) as { ok?: boolean; message?: string; error?: string };
      setResult({ ok: body.ok === true, message: body.message ?? body.error ?? "Oura couldn't be synced. Please try again." });
      const next = await readDevices();
      if (next) setDevices(next);
      if (body.ok) onImported();
    } catch {
      setResult({ ok: false, message: "Oura couldn't be synced. Please try again." });
    } finally {
      setSyncing(false);
    }
  };

  if (devices === "loading") return <p className={styles.panelIntro} role="status">Checking your Oura connection…</p>;
  if (!devices || (!devices.available && !devices.connection)) return children;

  const { connection } = devices;
  const live = connection && !connection.needsReconnect;
  return (
    <>
      <section className={styles.importPanel} aria-labelledby="oura-connect-title">
        <p className={styles.eyebrow}>OURA</p>
        <h2 id="oura-connect-title" className={styles.connectTitle}>{live ? "Oura is connected" : "Connect Oura"}</h2>
        <p className={styles.panelIntro}>
          {live
            ? `New days arrive by themselves. ${connection.lastSyncedAt ? `Last synced ${when(connection.lastSyncedAt)}.` : "Not synced yet."}`
            : "Log in at Oura once and your last 90 days come in, then new days arrive by themselves: steps, active calories, sleep, breathing sessions, HRV and resting heart rate. You need an active Oura Membership."}
        </p>
        {connection?.problem && !result && <p className={styles.panelIntro} role="alert">{connection.problem}</p>}
        <div className={styles.connectActions}>
          {live ? (
            <button type="button" className="button" disabled={syncing} onClick={() => void sync()}>
              {syncing ? "Syncing…" : "Sync now"}
            </button>
          ) : devices.available ? (
            // A plain link, not a Next link: the approval page is on Oura's site.
            // eslint-disable-next-line @next/next/no-html-link-for-pages -- a route that redirects to Oura, not a page
            <a className="button" href="/api/connections/oura/start">{connection ? "Connect Oura again" : "Connect Oura"}</a>
          ) : null}
          {connection && <Link className="button-secondary" href="/home/settings/connections">Manage connection</Link>}
        </div>
        {result && (
          <p className={result.ok ? styles.successMessage : styles.panelIntro} role={result.ok ? "status" : "alert"}>
            {result.message}
          </p>
        )}
      </section>
      <details className={styles.fileInstead}>
        <summary>Import an Oura export file instead</summary>
        <p className={styles.panelIntro}>For days older than 90 days, or if you don&apos;t have an Oura Membership.</p>
        {children}
      </details>
    </>
  );
}
