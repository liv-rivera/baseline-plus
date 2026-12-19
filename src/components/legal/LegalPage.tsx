import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import styles from "./LegalPage.module.css";

/** Shared layout for the public About, Privacy and Terms pages. */
export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  /** Shown as "Last updated", e.g. "19 December 2026". */
  updated?: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <span className={styles.mark} aria-hidden="true">B</span>
          Baseline+
        </Link>
      </header>
      <main className={styles.main}>
        <article className={styles.article}>
          <h1>{title}</h1>
          {updated ? <p className={styles.updated}>Last updated {updated}</p> : null}
          {intro ? <div className={styles.intro}>{intro}</div> : null}
          {children}
        </article>
      </main>
      <SiteFooter className={styles.footer} />
    </div>
  );
}
