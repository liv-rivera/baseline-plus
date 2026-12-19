/**
 * The plan shown on Settings > Plan & billing. Baseline+ is free during the beta and has no
 * payment provider yet, so this is the single place to change when paid plans arrive: swap the
 * constant for a lookup against the billing provider and the page keeps working.
 */
export interface Plan {
  name: string;
  price: string;
  status: "Active";
  summary: string;
  includes: string[];
}

export const CURRENT_PLAN: Plan = {
  name: "Beta",
  price: "Free",
  status: "Active",
  summary: "Everything in Baseline+ is free while the beta runs.",
  includes: [
    "Dashboard, journal and daily check-in",
    "Apple Health and spreadsheet imports",
    "Your full history, with download any time",
  ],
};
