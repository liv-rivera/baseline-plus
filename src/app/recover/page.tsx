import { RecoveryForm } from "@/components/RecoveryForm";
import styles from "../page.module.css";

export default async function Recover({ searchParams }: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[]; action?: string; email?: string | string[]; from?: string | string[] }>;
}) {
  const { token, error, action, email, from } = await searchParams;
  const prefill = typeof email === "string" && email.length <= 254 ? email.trim().toLowerCase() : "";
  return (
    <main className={`${styles.page} ${styles.recoverPage}`}>
      <RecoveryForm
        token={typeof token === "string" && !error ? token : undefined}
        invalidLink={Boolean(error)}
        verify={action === "verify" && !token}
        email={prefill}
        fromApp={from === "app"}
      />
    </main>
  );
}
