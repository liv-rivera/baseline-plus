import { File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { Share } from 'react-native';

import { pageHtml, type Page } from './page';

const MARGIN = 48;

/** Makes the PDF on the phone and opens the share sheet. It never goes through our server. */
export async function sharePage(page: Page) {
  const { uri } = await printToFileAsync({
    html: pageHtml(page),
    margins: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
  });
  const file = new File(uri);
  try {
    // The printed file has a random name, and this one is what the other person sees.
    await file.move(new File(Paths.cache, 'About my health and training.pdf'), { overwrite: true });
    await Share.share({ url: file.uri });
  } finally {
    // It holds health data, so no copy stays behind once the share sheet closes.
    if (file.exists) file.delete();
  }
}
