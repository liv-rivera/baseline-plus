import Link from "next/link";
import type { ReactNode } from "react";
import { photographerUrl, photoPageUrl, photos } from "@/lib/photos";
import { SiteFooter } from "./SiteFooter";
import { SitePhoto } from "./SitePhoto";
import styles from "./PublicPage.module.css";

const nav = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
];

/** Header, page body and full footer for the public site pages. */
export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/">
            <span className={styles.mark} aria-hidden="true">B</span>
            Baseline+
          </Link>
          <nav aria-label="Site" className={styles.nav}>
            {nav.map(({ href, label }) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
            <Link className={styles.signIn} href="/">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** Large page intro: kicker, headline, a short lead paragraph and an optional photo beside it. */
export function Hero({
  kicker,
  title,
  children,
  photo,
}: {
  kicker?: string;
  title: ReactNode;
  children?: ReactNode;
  photo?: string;
}) {
  return (
    <section className={photo ? `${styles.hero} ${styles.heroWithPhoto}` : styles.hero}>
      <div className={photo ? `${styles.container} ${styles.heroGrid}` : styles.container}>
        <div>
          {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
          <h1>{title}</h1>
          {children ? <div className={styles.lead}>{children}</div> : null}
        </div>
        {photo ? (
          <SitePhoto
            photoKey={photo}
            className={styles.heroPhoto}
            sizes="(max-width: 860px) 100vw, 46vw"
            priority
          />
        ) : null}
      </div>
    </section>
  );
}

/** A row of one to three photos between sections. */
export function PhotoBand({ photos: keys }: { photos: string[] }) {
  return (
    <section className={styles.photoBand}>
      <div className={`${styles.container} ${styles.photoRow}`} data-count={keys.length}>
        {keys.map((key) => (
          <SitePhoto
            key={key}
            photoKey={key}
            className={styles.bandPhoto}
            sizes={keys.length === 1 ? "(max-width: 1120px) 100vw, 1120px" : "(max-width: 860px) 100vw, 380px"}
          />
        ))}
      </div>
    </section>
  );
}

/** Credits for every photo on the site (the Unsplash License doesn't require them, but we give them). */
export function PhotoCredits() {
  return (
    <ul className={styles.credits}>
      {photos.map((photo) => (
        <li key={photo.key}>
          <a href={photoPageUrl(photo)}>{photo.alt}</a> by{" "}
          <a href={photographerUrl(photo)}>@{photo.photographer}</a> on Unsplash
        </li>
      ))}
    </ul>
  );
}

export function Section({
  title,
  intro,
  children,
  muted = false,
}: {
  title?: string;
  intro?: ReactNode;
  children: ReactNode;
  muted?: boolean;
}) {
  return (
    <section className={muted ? `${styles.section} ${styles.muted}` : styles.section}>
      <div className={styles.container}>
        {title ? <h2 className={styles.sectionTitle}>{title}</h2> : null}
        {intro ? <p className={styles.sectionIntro}>{intro}</p> : null}
        {children}
      </div>
    </section>
  );
}

export function Cards({ items, numbered = false }: { items: { title: string; body: ReactNode }[]; numbered?: boolean }) {
  return (
    <ul className={numbered ? `${styles.cards} ${styles.numbered}` : styles.cards}>
      {items.map((item, i) => (
        <li key={item.title} className={styles.card}>
          {numbered ? <span className={styles.step}>{i + 1}</span> : null}
          <h3>{item.title}</h3>
          <div>{item.body}</div>
        </li>
      ))}
    </ul>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className={styles.faq}>
      {items.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <div className={styles.answer}>{item.a}</div>
        </details>
      ))}
    </div>
  );
}

export function CallToAction({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.cta}>
      <div className={styles.container}>
        <h2>{title}</h2>
        <div className={styles.ctaActions}>{children}</div>
      </div>
    </section>
  );
}

export const buttonStyles = { primary: styles.primary, secondary: styles.secondary };
