import type { SiteAccess } from '~/lib/sites/access';
import { t } from '~/lib/i18n';
import { normalizeHostname } from '~/lib/settings';

/** What the popup can offer for the active tab. */
export type TabTarget =
  | { kind: 'site'; hostname: string }
  | { kind: 'unsupported'; reason: 'browser-page' | 'web-store' | 'file' | 'unknown' };

// Chrome blocks content scripts on its Web Store regardless of host permissions.
const WEB_STORE_HOSTS = new Set(['chromewebstore.google.com']);

/**
 * Classify the active tab's URL. A per-site switch only makes sense for http(s) pages, where the
 * content script runs; local files have no hostname to key the setting by.
 */
export function describeTabUrl(url: string | undefined): TabTarget {
  if (url === undefined) return { kind: 'unsupported', reason: 'unknown' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { kind: 'unsupported', reason: 'unknown' };
  }
  if (parsed.protocol === 'file:') return { kind: 'unsupported', reason: 'file' };
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { kind: 'unsupported', reason: 'browser-page' };
  }
  const hostname = normalizeHostname(parsed.hostname);
  if (hostname === '') return { kind: 'unsupported', reason: 'unknown' };
  if (
    WEB_STORE_HOSTS.has(hostname) ||
    (hostname === 'chrome.google.com' && parsed.pathname.startsWith('/webstore'))
  ) {
    return { kind: 'unsupported', reason: 'web-store' };
  }
  return { kind: 'site', hostname };
}

export function unsupportedNote(target: Extract<TabTarget, { kind: 'unsupported' }>): string {
  return t().popup.unsupported[target.reason];
}

/** One line on whether AInonim runs on the tab's site, and why not. */
export function accessText(access: SiteAccess): string {
  return t().popup.access[access.reason];
}
