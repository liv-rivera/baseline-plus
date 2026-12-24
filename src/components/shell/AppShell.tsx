"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BookOpen, LayoutDashboard, MessageSquare, Settings, Upload } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/site/SiteFooter";
import { UserDetailsPopup } from "@/components/UserDetailsPopup";
import { dashboardPages, isDashboardPath } from "./dashboardPages";
import { SignOutButton } from "./SignOutButton";
import { REQUEST_ACCESS } from "@/components/site/siteLinks";
import styles from "./AppShell.module.css";

const navItems = [
  { href: "/home", label: "Dashboard", icon: LayoutDashboard },
  { href: "/home/journal", label: "Journal", icon: BookOpen },
  { href: "/home/import", label: "Import", icon: Upload },
  { href: "/home/settings", label: "Settings", icon: Settings },
];

const FEEDBACK = "/home/feedback";

const isActive = (pathname: string, href: string) =>
  href === "/home" ? isDashboardPath(pathname) : pathname.startsWith(href);

/** Sidebar layout shared by every signed-in page and the read-only /demo. */
export function AppShell({ children, demo = false }: { children: ReactNode; demo?: boolean }) {
  const pathname = usePathname() ?? "";

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href={demo ? "/" : "/home"}>
          <BrandMark className={styles.mark} />
          Baseline+
        </Link>
        {/* In the demo the items are plain text, so give the scrolling strip its own tab stop. */}
        <nav className={styles.nav} aria-label="Main" tabIndex={demo ? 0 : undefined}>
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = demo ? href === "/home" : isActive(pathname, href);
            const content = (
              <>
                <Icon size={18} strokeWidth={2} aria-hidden="true" />
                {label}
              </>
            );
            if (demo) {
              return (
                <span
                  key={href}
                  className={active ? styles.active : styles.disabled}
                  aria-current={active ? "page" : undefined}
                  aria-disabled={active ? undefined : "true"}
                >
                  {content}
                </span>
              );
            }
            const link = (
              <Link
                key={href}
                href={href}
                className={active ? styles.active : styles.link}
                aria-current={active && pathname === href ? "page" : undefined}
              >
                {content}
              </Link>
            );
            if (href !== "/home") return link;
            // Dashboard's detail pages sit under it (hidden on phones, where the tabs take over).
            return (
              <div key={href} className={styles.group}>
                {link}
                <ul className={styles.subnav} aria-label="Dashboard details">
                  {dashboardPages.map((page) => (
                    <li key={page.href}>
                      <Link
                        href={page.href}
                        className={pathname === page.href ? styles.subActive : styles.subLink}
                        aria-current={pathname === page.href ? "page" : undefined}
                      >
                        <page.icon size={15} strokeWidth={2} aria-hidden="true" />
                        {page.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <div className={styles.footer}>
          {demo ? (
            <>
              <p className={styles.demoNote}>Sample data · read-only</p>
              <Link className={styles.demoCta} href={REQUEST_ACCESS}>Request beta access</Link>
            </>
          ) : (
            <>
              <Link
                className={styles.feedback}
                href={pathname === FEEDBACK ? FEEDBACK : `${FEEDBACK}?from=${encodeURIComponent(pathname)}`}
                aria-current={pathname === FEEDBACK ? "page" : undefined}
              >
                <MessageSquare size={18} strokeWidth={2} aria-hidden="true" />
                <span>Send feedback</span>
              </Link>
              <SignOutButton />
              <UserDetailsPopup />
            </>
          )}
        </div>
      </aside>
      <div className={styles.content}>
        <main id="main-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
        <SiteFooter variant="compact" className={styles.siteFooter} />
      </div>
    </div>
  );
}
