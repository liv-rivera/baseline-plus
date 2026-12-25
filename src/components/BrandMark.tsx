/**
 * The small b drawn as one line that runs out along the baseline, with the plus in its bowl.
 * The strokes are thicker than in the app icon (scripts/brand/logo.svg) so they hold up at
 * this size. The square behind it, and `--brand-plus`, come from the parent's styles.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      <svg viewBox="98 81 854 854" width="100%" height="100%" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path
          stroke="currentColor"
          strokeWidth="96"
          d="M283 230V616A170 170 0 1 0 453 446A170 170 0 0 0 283 616M453 786H767"
        />
        <path stroke="var(--brand-plus)" strokeWidth="68" d="M399 616H507M453 562V670" />
      </svg>
    </span>
  );
}
