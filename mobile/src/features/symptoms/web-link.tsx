import { Pressable } from 'react-native';

import { AppText } from '@/components/app-text';
import { openWebPage } from '@/components/external-link';
import { webUrl } from '@/lib/config';

/** A link to a page on the website, or anywhere else when given a full address. */
export function WebLink({ path, label }: { path: string; label: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={12}
      onPress={() => openWebPage(path.startsWith('https://') ? path : webUrl(path))}>
      <AppText variant="label" tone="accent">
        {label}
      </AppText>
    </Pressable>
  );
}
