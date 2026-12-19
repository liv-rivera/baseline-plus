import Link from "next/link";
import type { ReactNode } from "react";
import { PublicPage } from "./PublicPage";
import { legalLinks } from "./siteLinks";
import styles from "./LegalDocument.module.css";

/** Legal document layout: list of legal pages beside the document text. */
export function LegalDocument({
  path,
  title,
  updated,
  children,
}: {
  /** This page's path, to mark it in the side list. */
  path: string;
  title: string;
  /** e.g. "December 19, 2026" */
  updated: string;
  children: ReactNode;
}) {
  return (
    <PublicPage>
      <div className={styles.layout}>
        <aside className={styles.aside}>
          <p className={styles.asideTitle}>Legal</p>
          <nav aria-label="Legal documents">
            <ul>
              {legalLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} aria-current={href === path ? "page" : undefined}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <article className={styles.article}>
          <h1>{title}</h1>
          <p className={styles.updated}>Last updated: {updated}</p>
          {children}
        </article>
      </div>
    </PublicPage>
  );
}

/** Numbered sections with an anchor list at the top, like most published policies. */
export function Sections({ sections }: { sections: { id: string; title: string; body: ReactNode }[] }) {
  return (
    <>
      <nav className={styles.toc} aria-label="Contents">
        <p>Contents</p>
        <ol>
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>{s.title}</a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
          <h2 id={`${s.id}-h`}>
            {i + 1}. {s.title}
          </h2>
          {s.body}
        </section>
      ))}
    </>
  );
}

export const legalStyles = { caps: styles.caps };
