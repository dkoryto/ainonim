// Language of the extension's own pages (popup, options, report).
import { loadLocale, localizeDocument, watchLocale } from '~/lib/i18n';

/**
 * Read the language setting, put its texts into the page's HTML, and reload the page when the
 * setting changes, so everything drawn afterwards is in the new language too. Resolves before the
 * page's own code draws anything.
 */
export async function startLocalizedPage(
  doc: Document,
  reload: () => void = () => {
    doc.defaultView?.location.reload();
  },
): Promise<void> {
  await loadLocale();
  localizeDocument(doc);
  watchLocale(reload);
}
