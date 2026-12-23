import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CURRENT_PLAN } from "@/lib/plan";
import styles from "../settings.module.css";

export const metadata = { title: "Plan & billing · Baseline+" };

const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });

export default async function BillingSettings() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/log-in");
  const plan = CURRENT_PLAN;
  return (
    <>
      <p className={styles.lede}>Your plan, how you pay, and your receipts.</p>
      <section aria-labelledby="plan-heading">
        <div className={styles.planHead}>
          <div>
            <p className={styles.eyebrow}>Current plan</p>
            <h2 id="plan-heading">{plan.name}</h2>
          </div>
          <span className={styles.badge}>{plan.status}</span>
        </div>
        <p>{plan.summary}</p>
        <dl className={styles.facts}>
          <div>
            <dt>Price</dt>
            <dd>{plan.price}</dd>
          </div>
          <div>
            <dt>Started</dt>
            <dd>{longDate(new Date(session.user.createdAt))}</dd>
          </div>
          <div>
            <dt>Next payment</dt>
            <dd>None. Nothing renews.</dd>
          </div>
        </dl>
        <ul className={styles.includes}>
          {plan.includes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="payment-heading">
        <h2 id="payment-heading">Payment method</h2>
        <p>No card on file. You don&apos;t need one during the beta.</p>
      </section>
      <section aria-labelledby="history-heading">
        <h2 id="history-heading">Billing history</h2>
        <p>No receipts yet. When there are payments, each receipt will be listed here to download.</p>
      </section>
      <section aria-labelledby="after-beta-heading" className={styles.quiet}>
        <h2 id="after-beta-heading">After the beta</h2>
        <p>
          You won&apos;t be charged automatically. If paid plans arrive, you&apos;ll
          hear about it ahead of time and choose whether to sign up. Your data
          stays yours either way, and you can download it any time from{" "}
          <a href="/home/settings/data">Data &amp; privacy</a>.
        </p>
      </section>
    </>
  );
}
