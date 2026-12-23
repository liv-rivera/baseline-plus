/**
 * The only things Baseline+ counts. Privacy Policy, the privacy guide and Settings > Data & privacy
 * list these in words, so change them together (and the CHECK in database/migrations/020_usage_counts.sql).
 */
export const USAGE_FEATURES = {
  dashboard: "Dashboard",
  symptoms: "Symptoms page",
  journal: "Journal",
  check_in: "Check-ins",
  import: "Imports and devices",
  iphone_app: "iPhone app",
} as const;

export type UsageFeature = keyof typeof USAGE_FEATURES;

/** The features a browser may report. The rest are counted on the server when something is saved. */
export type PageFeature = "dashboard" | "symptoms" | "journal";

const PAGES: Record<string, PageFeature> = {
  "/home": "dashboard",
  "/home/steps": "dashboard",
  "/home/move-calories": "dashboard",
  "/home/rest": "dashboard",
  "/home/breathwork": "dashboard",
  "/home/symptoms": "symptoms",
  "/home/journal": "journal",
};

export const pageFeature = (path: string): PageFeature | null => (Object.hasOwn(PAGES, path) ? PAGES[path] : null);

export const isPageFeature = (value: unknown): value is PageFeature =>
  value === "dashboard" || value === "symptoms" || value === "journal";

/** Where a browser error happened, cut down to a known page so an address can't carry anything personal. */
export function errorPlace(path: unknown): string {
  if (typeof path !== "string") return "/home";
  if (pageFeature(path) || path === "/home/import") return path;
  return path.startsWith("/home/settings") ? "/home/settings" : "/home";
}

/** What to tell the person once their choice is saved. */
export const usageChoiceMessage = (on: boolean) =>
  on
    ? "Usage counts are on again, starting from today."
    : "Usage counts are off, and the ones we had for you are deleted.";
