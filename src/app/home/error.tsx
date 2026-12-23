"use client";

import Link from "next/link";
import { useEffect } from "react";
import styles from "./page.module.css";

/** Shown inside the app shell when a signed-in page fails, so the menu still works. */
export default function HomeError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "";
  // A digest means the server failed and has counted it already.
  useEffect(() => {
    if (digest) return;
    fetch("/api/usage/error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: location.pathname }),
    }).catch(() => {});
  }, [digest]);
  return (
    <div className={styles.page}>
      <title>Something went wrong · Baseline+</title>
      <h1 className={styles.title}>Something went wrong</h1>
      <div className={styles.dataState} role="alert">
        <h2>This page didn’t load.</h2>
        <p>
          It’s usually brief, and anything you already saved is safe. Try again, or use the menu to go somewhere else.
          {digest ? <> If it keeps happening, email us and mention code {digest}.</> : null}
        </p>
        <button className="button" type="button" onClick={() => retry()}>
          Try again
        </button>
        <Link className="text-link" href="/contact">
          Contact us
        </Link>
      </div>
    </div>
  );
}
