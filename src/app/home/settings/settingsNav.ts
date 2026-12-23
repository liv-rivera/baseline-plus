import { ChartNoAxesColumn, ClipboardCheck, CreditCard, HeartPulse, Mail, ShieldCheck, UserRound, Watch } from "lucide-react";

export const SETTINGS_PAGES = [
  { href: "/home/settings/account", label: "Account", icon: UserRound, ownerOnly: false },
  { href: "/home/settings/about-you", label: "About you", icon: HeartPulse, ownerOnly: false },
  { href: "/home/settings/billing", label: "Plan & billing", icon: CreditCard, ownerOnly: false },
  { href: "/home/settings/check-in", label: "Daily check-in", icon: ClipboardCheck, ownerOnly: false },
  { href: "/home/settings/connections", label: "Connected devices", icon: Watch, ownerOnly: false },
  { href: "/home/settings/data", label: "Data & privacy", icon: ShieldCheck, ownerOnly: false },
  { href: "/home/settings/invites", label: "Beta invites", icon: Mail, ownerOnly: true },
  { href: "/home/settings/usage", label: "Beta usage", icon: ChartNoAxesColumn, ownerOnly: true },
] as const;
