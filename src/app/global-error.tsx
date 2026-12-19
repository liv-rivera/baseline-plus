"use client";

import "./globals.css";

/**
 * Last resort when the root layout itself fails. It has to bring its own
 * <html> and <body>, and avoids anything that might be what broke.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "";
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · Baseline+</title>
        <main
          style={{
            display: "grid",
            minHeight: "100vh",
            placeItems: "center",
            padding: 24,
          }}
        >
          <div style={{ maxWidth: 520, textAlign: "center" }}>
            <p style={{ color: "var(--muted)", fontWeight: 600 }}>Baseline+</p>
            <h1 style={{ margin: "12px 0", fontSize: 32 }}>Something went wrong on our side.</h1>
            <p style={{ color: "var(--muted)" }}>
              This is usually brief. Anything you already saved is safe.
              {digest ? <> If it keeps happening, email us and mention code {digest}.</> : null}
            </p>
            <p style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="button" type="button" onClick={() => retry()}>
                Try again
              </button>
              {/* A full page load, in case client navigation is what failed. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a className="button-secondary" href="/">
                Go to Baseline+
              </a>
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
