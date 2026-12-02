// Access beyond the AI chats: which optional host permissions a scope needs, which of them are
// missing, and asking for them. "Na wszystkich stronach" needs `<all_urls>`; "Tylko wybrane
// strony" one origin per site on the list; "Tylko w czatach AI" nothing (the chats are the
// manifest content script's own matches).
import { browser } from 'wxt/browser';
import { type SiteScope, matchesSitePattern, normalizeHostname } from '~/lib/settings';
import { ALL_SITES_ORIGIN, SITE_SCRIPT_FILE, originOfSitePattern } from './match-patterns';
import { adapterFor } from './index';

type Permissions = Pick<typeof browser.permissions, 'contains' | 'request'>;

/** The origins `scope` needs to work on the sites it covers. */
export function requiredOrigins(scope: SiteScope, allowedSites: readonly string[]): string[] {
  if (scope === 'all') return [ALL_SITES_ORIGIN];
  if (scope === 'list') return allowedSites.map(originOfSitePattern);
  return [];
}

/** The origins of `origins` that are not granted yet. */
export async function missingOrigins(
  origins: readonly string[],
  permissions: Permissions = browser.permissions,
): Promise<string[]> {
  const granted = await Promise.all(
    origins.map((origin) => permissions.contains({ origins: [origin] })),
  );
  return origins.filter((_origin, index) => !granted[index]);
}

/**
 * The origins the page at `url` needs under `scope`: none on a chat site or where the scope does
 * not reach; `<all_urls>` for "all"; the matching list entries' origins for "list".
 */
export function originsForPage(
  url: string,
  scope: SiteScope,
  allowedSites: readonly string[],
): string[] {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [];
  }
  if (adapterFor(parsed) !== null) return [];
  if (scope === 'all') return [ALL_SITES_ORIGIN];
  if (scope !== 'list') return [];
  const hostname = normalizeHostname(parsed.hostname);
  return allowedSites
    .filter((pattern) => matchesSitePattern(hostname, pattern))
    .map(originOfSitePattern);
}

/** Run the content script in an open tab now (the popup does this right after the user allows it). */
export async function injectSiteScript(
  tabId: number,
  scripting: Pick<typeof browser.scripting, 'executeScript'> = browser.scripting,
): Promise<void> {
  await scripting.executeScript({ target: { tabId, allFrames: true }, files: [SITE_SCRIPT_FILE] });
}

/**
 * Ask Chrome for `origins`. Must run from a user's click (Chrome shows its prompt then).
 * Resolves with whether everything was granted; nothing to ask for counts as granted.
 */
export async function requestOrigins(
  origins: readonly string[],
  permissions: Permissions = browser.permissions,
): Promise<boolean> {
  if (origins.length === 0) return true;
  return permissions.request({ origins: [...origins] });
}
