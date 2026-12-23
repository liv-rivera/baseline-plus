import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isOwnerEmail } from "@/lib/betaInvites";
import { SettingsNav } from "./SettingsNav";
import page from "../journal/journal.module.css";
import styles from "./settings.module.css";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const owner = session.user.emailVerified && isOwnerEmail(session.user.email);
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <h1>Settings</h1>
      </header>
      <SettingsNav owner={owner} />
      <div className={`${page.page} ${styles.body}`}>{children}</div>
    </div>
  );
}
