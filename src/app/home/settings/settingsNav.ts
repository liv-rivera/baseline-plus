import { ClipboardCheck, CreditCard, Mail, ShieldCheck, UserRound } from "lucide-react";

export const SETTINGS_PAGES = [
  { href: "/home/settings/account", label: "Account", icon: UserRound, ownerOnly: false },
  { href: "/home/settings/billing", label: "Plan & billing", icon: CreditCard, ownerOnly: false },
  { href: "/home/settings/check-in", label: "Daily check-in", icon: ClipboardCheck, ownerOnly: false },
  { href: "/home/settings/data", label: "Data & privacy", icon: ShieldCheck, ownerOnly: false },
  { href: "/home/settings/invites", label: "Beta invites", icon: Mail, ownerOnly: true },
] as const;
