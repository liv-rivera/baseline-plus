import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { needsWelcome } from "@/lib/aboutYouRepository";
import { SyncOnOpen } from "@/components/shell/SyncOnOpen";
import { AppShell } from "@/components/shell/AppShell";

export const runtime = "nodejs";

export default async function AuthenticatedHomeLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/log-in");
  }
  if (await needsWelcome(session.user.id)) redirect("/welcome");

  return (
    <AppShell>
      <SyncOnOpen />
      {children}
    </AppShell>
  );
}
