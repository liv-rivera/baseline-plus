import type { Metadata } from "next";
import { feedbackPage } from "./feedbackPage";
import { FeedbackForm } from "./FeedbackForm";
import journal from "../journal/journal.module.css";
import styles from "./feedback.module.css";

export const metadata: Metadata = { title: "Send feedback · Baseline+" };

export default async function Feedback({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  return (
    <div className={`${journal.page} ${styles.page}`}>
      <header>
        <h1>Send feedback</h1>
        <p>Something broken, confusing or missing? Tell us, and we&apos;ll reply by email if we need to know more.</p>
      </header>
      <FeedbackForm from={feedbackPage(from)} />
    </div>
  );
}
