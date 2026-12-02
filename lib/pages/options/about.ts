// Tab "O autorze": who makes AInonim and which version this is.
import { browser } from 'wxt/browser';
import { copyToClipboard, createSupportLinks } from '~/lib/pages/support';
import { t } from '~/lib/i18n';
import { heading, make } from './dom';

export const AUTHOR = 'Dariusz Koryto';

function row(doc: Document, term: string, value: Node | string): HTMLElement[] {
  const dd = make(doc, 'dd');
  dd.append(value);
  return [make(doc, 'dt', undefined, term), dd];
}

export function mountAbout(panel: HTMLElement): void {
  const doc = panel.ownerDocument;
  const version = browser.runtime.getManifest().version;
  const details = make(doc, 'dl', 'about');
  const text = t().options.about;
  details.append(...row(doc, text.author, AUTHOR), ...row(doc, text.version, version));
  panel.replaceChildren(
    ...heading(doc, text.title),
    make(doc, 'p', undefined, text.text),
    details,
    createSupportLinks(doc, { extensionId: browser.runtime.id, copy: copyToClipboard }),
  );
}
