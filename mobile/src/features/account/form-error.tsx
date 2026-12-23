import { AppText } from '@/components/app-text';

/** What went wrong with a form, read out when it appears. */
export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <AppText tone="warn" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {message}
    </AppText>
  );
}
