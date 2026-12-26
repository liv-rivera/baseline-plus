import { pageHtml, type Page } from './page';

/** The web preview is a browser: it opens the page in a tab, which can print it. */
export async function sharePage(page: Page) {
  const url = URL.createObjectURL(new Blob([pageHtml(page)], { type: 'text/html' }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
