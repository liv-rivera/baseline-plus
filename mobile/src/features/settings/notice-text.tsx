import { AppText } from '@/components/app-text';

import type { Notice } from './use-change';

/** What came of a change, read out when it appears. */
export function NoticeText({ notice }: { notice: Notice }) {
  if (!notice?.text) return null;
  return (
    <AppText
      variant="label"
      tone={notice.ok ? 'accent' : 'warn'}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      {notice.text}
    </AppText>
  );
}
