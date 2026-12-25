import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { compactLinks, footerGroups, MEDICAL_DISCLAIMER, REQUEST_ACCESS } from "./siteLinks";
import styles from "./SiteFooter.module.css";

const year = () => new Date().getFullYear();

/**
 * Site footer. "full" is the multi-column footer on public pages; "compact" is a
 * single row for the sign-in page and inside the app.
 */
export function SiteFooter({ variant = "full", className, requestLabel }: { variant?: "full" | "compact"; className?: string; requestLabel?: string }) {
  if (variant === "compact") {
    return (
      <footer className={[styles.compact, className].filter(Boolean).join(" ")}>
        <nav aria-label="Footer" className={styles.compactLinks}>
          {compactLinks.map(({ href, label }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <p className={styles.compactCopy}>© {year()} Baseline+ · Not a medical device</p>
      </footer>
    );
  }

  return (
    <footer className={[styles.full, className].filter(Boolean).join(" ")}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brandBlock}>
            <Link className={styles.brand} href="/about">
              <BrandMark className={styles.mark} />
              Baseline+
            </Link>
            <p className={styles.blurb}>
              A training and recovery dashboard for active people living with chronic illness.
            </p>
          </div>
          <nav aria-label="Footer" className={styles.columns}>
            {footerGroups.map((group) => (
              <div key={group.title} className={styles.column}>
                <h2>{group.title}</h2>
                <ul>
                  {group.links.map(({ href, label }) => (
                    <li key={href + label}>
                      <Link href={href}>{(href === REQUEST_ACCESS && requestLabel) || label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className={styles.bottom}>
          <p className={styles.disclaimer}>{MEDICAL_DISCLAIMER}</p>
          <p className={styles.copy}>© {year()} Baseline+. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
