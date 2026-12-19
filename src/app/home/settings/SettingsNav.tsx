"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SETTINGS_PAGES } from "./settingsNav";
import styles from "./settings.module.css";

/** Sub-navigation between the settings pages: a side list on wide screens, a scrolling row on phones. */
export function SettingsNav({ owner }: { owner: boolean }) {
  const pathname = usePathname() ?? "";
  return (
    <nav className={styles.nav} aria-label="Settings">
      {SETTINGS_PAGES.filter((page) => owner || !page.ownerOnly).map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={active ? styles.active : styles.link} aria-current={active ? "page" : undefined}>
            <Icon size={17} strokeWidth={2} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
