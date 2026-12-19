import Link from "next/link";
import styles from "./SiteFooter.module.css";

export const CONTACT_EMAIL = "hello@baselineplus.app";

const links = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/** Site-wide footer: About, Privacy, Terms and a contact address. */
export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={className ? `${styles.footer} ${className}` : styles.footer}>
      <nav aria-label="Site" className={styles.links}>
        {links.map(({ href, label }) => (
          <Link key={href} href={href}>
            {label}
          </Link>
        ))}
        <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
      </nav>
      <p className={styles.small}>
        © {new Date().getFullYear()} Baseline+ <span aria-hidden="true">·</span> Not medical advice
      </p>
    </footer>
  );
}
