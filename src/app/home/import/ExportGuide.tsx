import type { ReactNode } from "react";
import styles from "./ExportGuide.module.css";

// Step-by-step picture guides for getting an export out of each service.
// The pictures are simplified drawings, not screenshots: they show where to
// click or tap, so the person knows what to look for on their own screen.

export type GuideStep = { drawing: ReactNode; title: string; body: ReactNode };

type GuideProps = { id: string; title: string; steps: GuideStep[]; note: ReactNode };

export function ExportGuide({ id, title, steps, note }: GuideProps) {
  const titleId = `${id}-guide-title`;
  return (
    <section className={styles.guide} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.guideTitle}>
        {title}
      </h3>
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <div className={styles.drawingFrame}>{step.drawing}</div>
            <p className={styles.stepNumber}>Step {index + 1}</p>
            <h4>{step.title}</h4>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <p className={styles.note}>{note}</p>
    </section>
  );
}

/* ---------- Drawing parts ---------- */

export const Phone = ({ children, label }: { children: ReactNode; label: string }) => (
  <svg className={styles.drawing} viewBox="0 0 160 220" role="img" aria-label={label}>
    <rect x="22" y="4" width="116" height="212" rx="18" className={styles.phoneBody} />
    <rect x="28" y="10" width="104" height="200" rx="13" className={styles.screen} />
    <rect x="64" y="14" width="32" height="7" rx="3.5" className={styles.notch} />
    {children}
  </svg>
);

export const Row = ({ x = 38, y, width = 64, muted = true }: { x?: number; y: number; width?: number; muted?: boolean }) => (
  <rect x={x} y={y} width={width} height="5" rx="2.5" className={muted ? styles.lineMuted : styles.line} />
);

/** A browser window showing one web page. Content goes between y = 52 and y = 188. */
export const Browser = ({ children, label, address }: { children: ReactNode; label: string; address: string }) => (
  <svg className={styles.drawing} viewBox="0 0 160 220" role="img" aria-label={label}>
    <rect x="6" y="30" width="148" height="160" rx="8" className={styles.window} />
    <path d="M6 38 a8 8 0 0 1 8 -8 h132 a8 8 0 0 1 8 8 v10 h-148 z" className={styles.chrome} />
    <circle cx="14" cy="39" r="1.8" className={styles.dot} />
    <circle cx="20" cy="39" r="1.8" className={styles.dot} />
    <circle cx="26" cy="39" r="1.8" className={styles.dot} />
    <rect x="34" y="34" width="112" height="10" rx="5" className={styles.address} />
    <text x="40" y="41.2" className={styles.url}>
      {address}
    </text>
    {children}
  </svg>
);

/** A highlighted button with a dashed ring around it, drawn centred on cx. */
export const Target = ({ cx, y, width, text }: { cx: number; y: number; width: number; text: string }) => (
  <>
    <rect x={cx - width / 2} y={y} width={width} height="16" rx="8" className={styles.highlight} />
    <text x={cx} y={y + 10.8} textAnchor="middle" className={styles.action}>
      {text}
    </text>
    <rect x={cx - width / 2 - 5} y={y - 5} width={width + 10} height="26" rx="13" className={styles.ring} />
  </>
);

/** A settings-style page: a menu on the left with one item picked, and content on the right. */
export function MenuPage({
  label,
  address,
  items,
  active,
  heading,
  children,
}: {
  label: string;
  address: string;
  items: string[];
  active: number;
  heading: string;
  children?: ReactNode;
}) {
  return (
    <Browser label={label} address={address}>
      <line x1="62" y1="48" x2="62" y2="190" className={styles.divider} />
      {items.map((item, index) => {
        const y = 66 + index * 16;
        if (!item) return <Row key={`blank-${index}`} x={13} y={y - 5} width={34} />;
        return index === active ? (
          <g key={item}>
            <rect x="9" y={y - 8.5} width="50" height="13" rx="4" className={styles.highlight} />
            <text x="13" y={y} className={styles.menuActive}>
              {item}
            </text>
            <rect x="7" y={y - 11.5} width="54" height="19" rx="6" className={styles.ring} />
          </g>
        ) : (
          <text key={item} x="13" y={y} className={styles.menuText}>
            {item}
          </text>
        );
      })}
      <text x="70" y="66" className={styles.pageTitle}>
        {heading}
      </text>
      {children ?? (
        <>
          <Row x={70} y={76} width={70} />
          <Row x={70} y={86} width={56} />
          <rect x="68" y="100" width="78" height="30" rx="5" className={styles.card} />
          <Row x={74} y={108} width={46} muted={false} />
          <Row x={74} y={118} width={60} />
        </>
      )}
    </Browser>
  );
}

/** A page with a heading, a few lines of text and one button to press. */
export function ButtonPage({
  label,
  address,
  heading,
  button,
  buttonWidth = 84,
}: {
  label: string;
  address: string;
  heading: string;
  button: string;
  buttonWidth?: number;
}) {
  return (
    <Browser label={label} address={address}>
      <text x="80" y="76" textAnchor="middle" className={styles.pageTitle}>
        {heading}
      </text>
      <Row x={36} y={88} width={88} />
      <Row x={44} y={98} width={72} />
      <Row x={52} y={108} width={56} />
      <Target cx={80} y={130} width={buttonWidth} text={button} />
    </Browser>
  );
}

/** An email arriving with a download button in it. */
export function MailDrawing({ label, from, subject, button }: { label: string; from: string; subject: string; button: string }) {
  return (
    <Browser label={label} address="Your email">
      <circle cx="24" cy="66" r="7" className={styles.avatar} />
      <text x="36" y="64" className={styles.menuText}>
        {from}
      </text>
      <Row x={36} y={68} width={40} />
      <text x="16" y="92" className={styles.mailSubject}>
        {subject}
      </text>
      <Row x={16} y={102} width={120} />
      <Row x={16} y={112} width={96} />
      <Target cx={80} y={134} width={64} text={button} />
    </Browser>
  );
}

/** The downloaded file going onto this page's drop area. */
export function DropDrawing({ label, file }: { label: string; file: string }) {
  return (
    <svg className={styles.drawing} viewBox="0 0 160 220" role="img" aria-label={label}>
      <rect x="10" y="40" width="140" height="96" rx="8" className={styles.phoneBody} />
      <rect x="16" y="46" width="128" height="84" rx="4" className={styles.screen} />
      <path d="M8 140 h144 l-8 10 h-128 z" className={styles.phoneBody} />
      <rect x="44" y="52" width="72" height="14" rx="4" className={styles.fileChip} />
      <text x="80" y="61.6" textAnchor="middle" className={styles.file}>
        {file}
      </text>
      <path d="M80 69 v9" className={styles.arrow} />
      <path d="M75.5 74 l4.5 5 l4.5 -5" className={styles.arrow} />
      <rect x="28" y="84" width="104" height="40" rx="6" className={styles.dropBox} />
      <text x="80" y="107" textAnchor="middle" className={styles.dropText}>
        Drop it here
      </text>
    </svg>
  );
}
