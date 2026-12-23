import { File, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';

import { openWebPage } from '@/components/external-link';
import { api } from '@/lib/api';
import { webUrl } from '@/lib/config';

const EXPORT_TIMEOUT_MS = 60_000;

/** Fetches every record as one file and opens the share sheet, which can save it to Files or send it on. */
export async function exportRecords() {
  // The web preview is a browser, which downloads the file itself.
  if (Platform.OS === 'web') return openWebPage(webUrl('/api/export'));
  const records = await api<unknown>('/api/export', { timeoutMs: EXPORT_TIMEOUT_MS });
  const file = new File(Paths.cache, 'baseline-records.json');
  try {
    file.create({ overwrite: true });
    file.write(JSON.stringify(records, null, 2));
    await Share.share({ url: file.uri });
  } finally {
    // It holds health data, so no copy stays behind once the share sheet closes.
    if (file.exists) file.delete();
  }
}
