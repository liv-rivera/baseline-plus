export const CONTACT_EMAIL = "hello@baselineplus.app";

/** The request form on the homepage. */
export const REQUEST_ACCESS = "/#request-access";

export type SiteLink = { href: string; label: string };

/** Footer columns, in the order shown. */
export const footerGroups: { title: string; links: SiteLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/research", label: "The research" },
      { href: "/demo", label: "Sample dashboard" },
      { href: REQUEST_ACCESS, label: "Request beta access" },
      { href: "/log-in", label: "Log in" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help & FAQ" },
      { href: "/security", label: "Trust & security" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/accessibility", label: "Accessibility" },
    ],
  },
];

/** Links shown in the one-row footer inside the app and on the sign-in page. */
export const compactLinks: SiteLink[] = [
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
  { href: "/contact", label: "Contact" },
  { href: "/security", label: "Trust & security" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/** Documents listed beside each legal page. */
export const legalLinks: SiteLink[] = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Use" },
  { href: "/privacy-guide", label: "Data & privacy guide" },
  { href: "/security", label: "Trust & security" },
  { href: "/accessibility", label: "Accessibility" },
];

export const MEDICAL_DISCLAIMER =
  "Baseline+ is not a medical device and does not diagnose, treat, cure or prevent any disease or condition. Talk to your doctor before making changes to your training or care.";
