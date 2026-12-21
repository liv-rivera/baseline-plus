"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dashboardPages } from "./dashboardPages";
import styles from "./DashboardTabs.module.css";

const tabs = [{ href: "/home", label: "Overview" }, ...dashboardPages];

/** Tabs across the top of the dashboard and its detail pages, so the details are easy to find. */
export function DashboardTabs() {
  const pathname = usePathname() ?? "";
  const navRef = useRef<HTMLElement>(null);
  // On a phone the strip scrolls sideways, so bring the current tab into view.
  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);
  return (
    <nav ref={navRef} className={styles.tabs} aria-label="Dashboard pages">
      {tabs.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={active ? `${styles.tab} ${styles.active}` : styles.tab}
            aria-current={active ? "page" : undefined}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
