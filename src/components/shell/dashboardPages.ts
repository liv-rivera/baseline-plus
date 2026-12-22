import { Footprints, Flame, HeartPulse, Moon, Wind, type LucideIcon } from "lucide-react";

export type DashboardPage = { href: string; label: string; icon: LucideIcon };

/** Chart colours for the metric pages; keep in step with --metric-* in globals.css. */
export const metricColors = {
  steps: "#2f6fdb",
  move: "#d9481f",
  rest: "#6b4fc4",
  breathe: "#0f8a9b",
} as const;

/**
 * Detail pages that sit under Dashboard: in the sidebar and in the tab strip at the
 * top of the dashboard and each detail page. Add a page here and it shows up in both.
 */
export const dashboardPages: DashboardPage[] = [
  { href: "/home/symptoms", label: "Symptoms", icon: HeartPulse },
  { href: "/home/steps", label: "Steps", icon: Footprints },
  { href: "/home/move-calories", label: "Move", icon: Flame },
  { href: "/home/rest", label: "Rest", icon: Moon },
  { href: "/home/breathwork", label: "Breathwork", icon: Wind },
];

export const isDashboardPath = (pathname: string) =>
  pathname === "/home" || dashboardPages.some((page) => pathname === page.href);
